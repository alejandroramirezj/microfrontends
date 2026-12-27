export const FIRECRAWL_SCRAPE = "https://api.firecrawl.dev/v2/scrape";
export const FIRECRAWL_BATCH_SCRAPE = "https://api.firecrawl.dev/v2/batch/scrape";
export const FIRECRAWL_SEARCH = "https://api.firecrawl.dev/v2/search";
export const FIRECRAWL_MAX_AGE_MS = 604_800_000;
export const FIRECRAWL_TIMEOUT_MS = 25_000;
export const SKIPASS_TTL_SECONDS = 7 * 24 * 3600;

export interface FirecrawlResult {
	ok: boolean;
	status: number;
	data: unknown;
	error: string | null;
}

export interface SkiPassExtract {
	price: number | null;
	name: string | null;
}

export interface ResortEventExtract {
	name: string;
	summary: string;
	sourceUrl?: string;
	datesLabel?: string;
	startDate?: string;
	endDate?: string;
}

export interface SearchHit {
	url: string;
	title: string;
	description: string;
	highlights: string;
	markdown: string;
}

function money(value: number): number {
	return Math.round(value * 100) / 100;
}

function asRecord(value: unknown): Record<string, unknown> | null {
	return value && typeof value === "object" ? (value as Record<string, unknown>) : null;
}

function readError(payload: unknown, fallback: string): string {
	const obj = asRecord(payload);
	if (!obj) return fallback;
	if (typeof obj.error === "string" && obj.error.trim()) return obj.error.trim();
	if (typeof obj.message === "string" && obj.message.trim()) return obj.message.trim();
	return fallback;
}

export function scrapeMarkdownOptions(): Record<string, unknown> {
	return {
		formats: ["markdown"],
		onlyMainContent: true,
		maxAge: FIRECRAWL_MAX_AGE_MS,
	};
}

export async function firecrawlRequest(
	url: string,
	apiKey: string,
	init: { method?: "GET" | "POST"; body?: Record<string, unknown>; timeoutMs?: number },
): Promise<FirecrawlResult> {
	const timeoutMs = init.timeoutMs ?? FIRECRAWL_TIMEOUT_MS;
	try {
		const res = await fetch(url, {
			method: init.method ?? "POST",
			headers: {
				Authorization: `Bearer ${apiKey}`,
				"Content-Type": "application/json",
			},
			body: init.body ? JSON.stringify(init.body) : undefined,
			signal: AbortSignal.timeout(timeoutMs),
		});
		let payload: unknown = null;
		try {
			payload = await res.json();
		} catch {
			payload = null;
		}
		if (!res.ok) {
			return {
				ok: false,
				status: res.status,
				data: payload,
				error: readError(payload, `Firecrawl HTTP ${res.status}`),
			};
		}
		const obj = asRecord(payload);
		if (obj && obj.success === false) {
			return {
				ok: false,
				status: res.status,
				data: payload,
				error: readError(payload, "Firecrawl request failed"),
			};
		}
		return { ok: true, status: res.status, data: payload, error: null };
	} catch (err) {
		const message =
			err instanceof Error && err.name === "TimeoutError"
				? `Firecrawl timed out after ${timeoutMs} ms`
				: err instanceof Error
					? err.message
					: "Firecrawl request failed";
		return { ok: false, status: 0, data: null, error: message };
	}
}

export function extractMarkdownFromScrape(payload: unknown): string {
	const root = asRecord(payload);
	if (!root) return "";
	const data = asRecord(root.data) ?? root;
	if (typeof data.markdown === "string") return data.markdown;
	if (typeof root.markdown === "string") return root.markdown;
	return "";
}

export function parseSearchHits(payload: unknown): SearchHit[] {
	const root = asRecord(payload);
	if (!root) return [];
	const data = root.data;
	const dataObj = asRecord(data);
	const rawList = Array.isArray(dataObj?.web)
		? dataObj.web
		: Array.isArray(data)
			? data
			: Array.isArray(root.web)
				? root.web
				: [];
	const hits: SearchHit[] = [];
	for (const item of rawList) {
		const row = asRecord(item);
		if (!row) continue;
		const metadata = asRecord(row.metadata);
		const highlightsRaw = row.highlights;
		const highlights = Array.isArray(highlightsRaw)
			? highlightsRaw.map((part) => String(part)).join(" ")
			: typeof highlightsRaw === "string"
				? highlightsRaw
				: "";
		hits.push({
			url: typeof row.url === "string" ? row.url : typeof metadata?.sourceURL === "string" ? metadata.sourceURL : "",
			title: typeof row.title === "string" ? row.title : typeof metadata?.title === "string" ? metadata.title : "",
			description:
				typeof row.description === "string"
					? row.description
					: typeof metadata?.description === "string"
						? metadata.description
						: "",
			highlights,
			markdown: typeof row.markdown === "string" ? row.markdown : "",
		});
	}
	return hits;
}

function parseEuroAmount(raw: string): number | null {
	const normalized = raw.replace(/\s/g, "").replace(",", ".");
	const value = Number.parseFloat(normalized);
	if (!Number.isFinite(value)) return null;
	const price = money(value);
	return price > 10 && price < 250 ? price : null;
}

export function extractSkiPassPriceFromText(text: string): SkiPassExtract {
	if (!text.trim()) return { price: null, name: null };
	const windows: string[] = [];
	const keyword = /(adult|adulte|adulto|1[-\s]?day|day pass|forfait|skipass|ski pass|tageskarte)/gi;
	let match: RegExpExecArray | null;
	while ((match = keyword.exec(text))) {
		const start = Math.max(0, match.index - 80);
		windows.push(text.slice(start, match.index + 140));
	}
	const haystacks = windows.length > 0 ? windows : [text.slice(0, 2500)];
	const priceRe =
		/(?:€|eur)\s*(\d{2,3}(?:[.,]\d{1,2})?)|(\d{2,3}(?:[.,]\d{1,2})?)\s*(?:€|eur)/gi;
	for (const chunk of haystacks) {
		priceRe.lastIndex = 0;
		let priceMatch: RegExpExecArray | null;
		while ((priceMatch = priceRe.exec(chunk))) {
			const price = parseEuroAmount(priceMatch[1] || priceMatch[2] || "");
			if (price) {
				return { price, name: "Adult 1-day ski pass" };
			}
		}
	}
	return { price: null, name: null };
}

export function extractEventsFromText(
	text: string,
	sourceUrl?: string,
): ResortEventExtract[] {
	if (!text.trim()) return [];
	const lines = text
		.split(/\n+/)
		.map((line) => line.replace(/^#+\s*/, "").trim())
		.filter(Boolean);
	const events: ResortEventExtract[] = [];
	const eventHint =
		/\b(festival|event|concert|après|apres|party|week|cup|open|live|session|snowboxx|rise|rock the pistes)\b/i;
	const dateHint =
		/\b(\d{1,2}[./-]\d{1,2}(?:[./-]\d{2,4})?|\d{4}-\d{2}-\d{2}|january|february|march|april|december|janvier|février|mars|avril|décembre)\b/i;
	for (let i = 0; i < lines.length && events.length < 4; i++) {
		const line = lines[i];
		if (line.length < 8 || line.length > 90) continue;
		if (!eventHint.test(line) && !dateHint.test(line)) continue;
		if (/cookie|privacy|newsletter|subscribe/i.test(line)) continue;
		const next = lines[i + 1] && lines[i + 1].length < 180 ? lines[i + 1] : line;
		events.push({
			name: line.slice(0, 80),
			summary: next.slice(0, 220),
			sourceUrl,
			datesLabel: dateHint.test(`${line} ${next}`) ? next.slice(0, 80) : undefined,
		});
	}
	return events;
}

export async function extractSkiPassWithAi(
	ai: Ai | undefined,
	markdown: string,
	resortName: string,
): Promise<SkiPassExtract> {
	if (!ai || !markdown.trim()) return { price: null, name: null };
	try {
		const res = (await (ai.run as Function)("@cf/meta/llama-3.3-70b-instruct-fp8-fast", {
			messages: [
				{
					role: "system",
					content:
						"Extract the adult 1-day ski pass price in EUR. Return ONLY JSON {\"pricePerDayEur\": number, \"passName\": string}. If unknown, return {\"pricePerDayEur\": null}.",
				},
				{
					role: "user",
					content: `Resort: ${resortName}\n\n${markdown.slice(0, 3500)}`,
				},
			],
			temperature: 0,
			max_tokens: 80,
		})) as { response?: string };
		const text = typeof res?.response === "string" ? res.response : "";
		const jsonMatch = text.match(/\{[\s\S]*\}/);
		if (!jsonMatch) return { price: null, name: null };
		const parsed = JSON.parse(jsonMatch[0]) as {
			pricePerDayEur?: unknown;
			passName?: unknown;
		};
		const price =
			typeof parsed.pricePerDayEur === "number"
				? money(parsed.pricePerDayEur)
				: typeof parsed.pricePerDayEur === "string"
					? parseEuroAmount(parsed.pricePerDayEur)
					: null;
		return {
			price: price && price > 10 && price < 250 ? price : null,
			name: typeof parsed.passName === "string" ? parsed.passName : null,
		};
	} catch {
		return { price: null, name: null };
	}
}

export async function scrapeUrlMarkdown(
	url: string,
	apiKey: string,
	timeoutMs = FIRECRAWL_TIMEOUT_MS,
): Promise<FirecrawlResult & { markdown: string }> {
	const result = await firecrawlRequest(FIRECRAWL_SCRAPE, apiKey, {
		body: {
			url,
			...scrapeMarkdownOptions(),
			timeout: timeoutMs,
		},
		timeoutMs,
	});
	return { ...result, markdown: result.ok ? extractMarkdownFromScrape(result.data) : "" };
}

export async function searchSkiPassHits(
	query: string,
	apiKey: string,
	timeoutMs = FIRECRAWL_TIMEOUT_MS,
): Promise<FirecrawlResult & { hits: SearchHit[] }> {
	const result = await firecrawlRequest(FIRECRAWL_SEARCH, apiKey, {
		body: {
			query,
			limit: 3,
			highlights: true,
			timeout: timeoutMs,
		},
		timeoutMs,
	});
	return { ...result, hits: result.ok ? parseSearchHits(result.data) : [] };
}

export async function batchScrapeMarkdown(
	urls: string[],
	apiKey: string,
	timeoutMs = FIRECRAWL_TIMEOUT_MS,
): Promise<FirecrawlResult & { pages: Array<{ url: string; markdown: string }> }> {
	if (urls.length === 0) {
		return { ok: true, status: 200, data: null, error: null, pages: [] };
	}
	const started = await firecrawlRequest(FIRECRAWL_BATCH_SCRAPE, apiKey, {
		body: {
			urls,
			formats: ["markdown"],
			onlyMainContent: true,
			maxAge: FIRECRAWL_MAX_AGE_MS,
			ignoreInvalidURLs: true,
		},
		timeoutMs,
	});
	if (!started.ok) return { ...started, pages: [] };
	const startObj = asRecord(started.data);
	const jobId = typeof startObj?.id === "string" ? startObj.id : "";
	if (!jobId) {
		return {
			ok: false,
			status: started.status,
			data: started.data,
			error: "Firecrawl batch scrape did not return a job id",
			pages: [],
		};
	}

	const deadline = Date.now() + Math.max(timeoutMs, 20_000);
	let last: FirecrawlResult = started;
	while (Date.now() < deadline) {
		last = await firecrawlRequest(`${FIRECRAWL_BATCH_SCRAPE}/${jobId}`, apiKey, {
			method: "GET",
			timeoutMs: 12_000,
		});
		const statusObj = asRecord(last.data);
		const status = typeof statusObj?.status === "string" ? statusObj.status : "";
		if (!last.ok) return { ...last, pages: [] };
		if (status === "failed" || status === "cancelled") {
			return {
				ok: false,
				status: last.status,
				data: last.data,
				error: readError(last.data, `Firecrawl batch ${status}`),
				pages: [],
			};
		}
		if (status === "completed") {
			const rows = Array.isArray(statusObj?.data) ? statusObj.data : [];
			const pages = rows.map((item) => {
				const row = asRecord(item);
				const metadata = asRecord(row?.metadata);
				return {
					url:
						(typeof metadata?.sourceURL === "string" && metadata.sourceURL) ||
						(typeof metadata?.url === "string" && metadata.url) ||
						(typeof row?.url === "string" ? row.url : ""),
					markdown: typeof row?.markdown === "string" ? row.markdown : "",
				};
			});
			return { ...last, pages };
		}
		await new Promise((resolve) => setTimeout(resolve, 1200));
	}
	return {
		ok: false,
		status: last.status,
		data: last.data,
		error: "Firecrawl batch scrape timed out",
		pages: [],
	};
}
