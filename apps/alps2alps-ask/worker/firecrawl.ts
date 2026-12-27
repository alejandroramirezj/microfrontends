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

export type EventVibe = "party" | "music" | "festival" | "sport";

export interface ResortEventExtract {
	name: string;
	summary: string;
	sourceUrl?: string;
	datesLabel?: string;
	startDate?: string;
	endDate?: string;
	vibe?: EventVibe;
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

const EVENT_VIBES = new Set<EventVibe>(["party", "music", "festival", "sport"]);
const STALE_YEAR_RE = /\b(2023|2024|2025)\b/;
const STALE_SHORT_DATE_RE = /\b\d{1,2}[./-]\d{1,2}[./-](?:23|24|25)\b/;
const JUNK_EVENT_RE =
	/(?:°\s*[cf]\b|-?\d+(?:[.,]\d+)?\s*°|après[-\s]?demain|apres[-\s]?demain|\bdemain\b|aujourd['’]?hui|\btoday\b|\btomorrow\b|\bforecast\b|météo|\bmeteo\b|\bdownload\b|télécharger|\btelecharger\b|\bprogram(?:me)?s?\b|\bbrochure\b|\bpdf\b)/i;
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function stripMarkdownNoise(text: string): string {
	return text
		.replace(/!\[[^\]]*]\([^)]*\)/g, " ")
		.replace(/!\[[^\]]*]/g, " ")
		.replace(/\[([^\]]+)]\([^)]*\)/g, "$1")
		.replace(/<[^>]+>/g, " ")
		.replace(/https?:\/\/\S+/gi, " ")
		.replace(/www\.\S+/gi, " ")
		.replace(/[*_~`>#]+/g, " ")
		.replace(/\s+/g, " ")
		.trim();
}

export function sanitizeEventField(value: unknown, maxLen: number): string {
	if (typeof value !== "string") return "";
	return stripMarkdownNoise(value).slice(0, maxLen).trim();
}

export function currentSeasonStartIso(now = new Date()): string {
	const year = now.getUTCFullYear();
	const month = now.getUTCMonth() + 1;
	if (month <= 4) return `${year - 1}-12-01`;
	return `${year}-12-01`;
}

function parseIsoDate(raw?: string): string | null {
	if (!raw) return null;
	const iso = raw.match(/\b(20\d{2}-\d{2}-\d{2})\b/);
	return iso?.[1] ?? null;
}

export function isIsoDate(value?: string): value is string {
	return Boolean(value && ISO_DATE_RE.test(value));
}

export function eventOverlapsTripDates(
	event: { startDate?: string; endDate?: string },
	tripStart: string,
	tripEnd: string,
): boolean {
	if (!isIsoDate(event.startDate) || !isIsoDate(event.endDate)) return false;
	if (!isIsoDate(tripStart) || !isIsoDate(tripEnd)) return false;
	return event.startDate <= tripEnd && event.endDate >= tripStart;
}

export function eventIsUpcomingAfterTrip(
	event: { startDate?: string; endDate?: string },
	tripEnd: string,
): boolean {
	if (!isIsoDate(tripEnd)) return false;
	if (isIsoDate(event.startDate)) return event.startDate > tripEnd;
	return false;
}

function letterCount(value: string): number {
	return (value.match(/\p{L}/gu) ?? []).length;
}

export function isBareDateString(value: string): boolean {
	const trimmed = value.trim();
	return Boolean(trimmed) && /\d/.test(trimmed) && /^[\d\s./\-–—]+$/.test(trimmed);
}

export function hasHumanEventTitle(name: string): boolean {
	const letters = letterCount(name);
	if (letters < 4) return false;
	const compact = name.replace(/\s+/g, "");
	const nonLetters = compact.replace(/\p{L}/gu, "").length;
	return nonLetters <= letters;
}

export function isJunkEventText(name: string, summary = ""): boolean {
	if (JUNK_EVENT_RE.test(`${name} ${summary}`)) return true;
	if (isBareDateString(name) || isBareDateString(summary)) return true;
	if (!hasHumanEventTitle(name)) return true;
	return false;
}

export function isStaleEvent(
	event: {
		name?: string;
		summary?: string;
		datesLabel?: string;
		startDate?: string;
		endDate?: string;
	},
	now = new Date(),
): boolean {
	const haystack = `${event.name ?? ""} ${event.summary ?? ""} ${event.datesLabel ?? ""} ${event.startDate ?? ""} ${event.endDate ?? ""}`;
	if (STALE_YEAR_RE.test(haystack) || STALE_SHORT_DATE_RE.test(haystack)) {
		return true;
	}
	const seasonStart = currentSeasonStartIso(now);
	const end = parseIsoDate(event.endDate) || parseIsoDate(event.datesLabel);
	if (end && end < seasonStart) return true;
	const start = parseIsoDate(event.startDate);
	if (start && start < seasonStart && (!end || end < seasonStart)) return true;
	return false;
}

function inferEventVibe(text: string): EventVibe {
	const n = text.toLowerCase();
	if (/\b(festival|snowboxx|snowbombing|rise festival|rock the pistes)\b/.test(n)) {
		return "festival";
	}
	if (/\b(concert|live music|live band|dj|music)\b/.test(n)) return "music";
	if (/\b(race|cup|slalom|world cup|competition|sport)\b/.test(n)) return "sport";
	return "party";
}

export function sanitizeResortEvent(
	raw: Partial<ResortEventExtract> | null | undefined,
	sourceUrl?: string,
	now = new Date(),
): ResortEventExtract | null {
	if (!raw) return null;
	const name = sanitizeEventField(raw.name, 80);
	const summary = sanitizeEventField(raw.summary, 140);
	if (!name || name.length < 3) return null;
	if (/cookie|privacy|newsletter|subscribe/i.test(name)) return null;
	if (isJunkEventText(name, summary)) return null;
	const datesLabel = sanitizeEventField(raw.datesLabel, 80) || undefined;
	const startDate = isIsoDate(raw.startDate) ? raw.startDate : undefined;
	const endDate = isIsoDate(raw.endDate) ? raw.endDate : undefined;
	const vibe = EVENT_VIBES.has(raw.vibe as EventVibe)
		? (raw.vibe as EventVibe)
		: inferEventVibe(`${name} ${summary}`);
	const event: ResortEventExtract = {
		name,
		summary: summary || name,
		sourceUrl:
			typeof raw.sourceUrl === "string" && raw.sourceUrl.startsWith("http")
				? raw.sourceUrl
				: sourceUrl,
		datesLabel,
		startDate,
		endDate,
		vibe,
	};
	if (isStaleEvent(event, now)) return null;
	return event;
}

export function sanitizeResortEvents(
	events: Array<Partial<ResortEventExtract>>,
	sourceUrl?: string,
	now = new Date(),
): ResortEventExtract[] {
	const out: ResortEventExtract[] = [];
	for (const raw of events) {
		const clean = sanitizeResortEvent(raw, sourceUrl, now);
		if (!clean) continue;
		if (out.some((item) => item.name.toLowerCase() === clean.name.toLowerCase())) {
			continue;
		}
		out.push(clean);
		if (out.length >= 6) break;
	}
	return out;
}

export function extractEventsFromText(
	text: string,
	sourceUrl?: string,
	now = new Date(),
): ResortEventExtract[] {
	if (!text.trim()) return [];
	const cleaned = text
		.replace(/!\[[^\]]*]\([^)]*\)/g, " ")
		.replace(/<[^>]+>/g, " ");
	const lines = cleaned
		.split(/\n+/)
		.map((line) => stripMarkdownNoise(line.replace(/^#+\s*/, "")))
		.filter(Boolean);
	const events: Array<Partial<ResortEventExtract>> = [];
	const eventHint =
		/\b(festival|event|concert|après|apres|party|week|cup|open|live|session|snowboxx|rise|rock the pistes)\b/i;
	const dateHint =
		/\b(\d{1,2}[./-]\d{1,2}(?:[./-]\d{2,4})?|\d{4}-\d{2}-\d{2}|january|february|march|april|december|janvier|février|mars|avril|décembre)\b/i;
	for (let i = 0; i < lines.length && events.length < 6; i++) {
		const line = lines[i];
		if (line.length < 8 || line.length > 90) continue;
		if (!eventHint.test(line) && !dateHint.test(line)) continue;
		if (/cookie|privacy|newsletter|subscribe/i.test(line)) continue;
		if (isJunkEventText(line, lines[i + 1] || "")) continue;
		const next = lines[i + 1] && lines[i + 1].length < 180 ? lines[i + 1] : line;
		events.push({
			name: line.slice(0, 80),
			summary: next.slice(0, 140),
			sourceUrl,
			datesLabel: dateHint.test(`${line} ${next}`) ? next.slice(0, 80) : undefined,
		});
	}
	return sanitizeResortEvents(events, sourceUrl, now);
}

const EVENTS_JSON_SCHEMA = {
	type: "object",
	properties: {
		events: {
			type: "array",
			items: {
				type: "object",
				properties: {
					name: { type: "string" },
					datesLabel: { type: "string" },
					startDate: { type: "string" },
					endDate: { type: "string" },
					vibe: { type: "string", enum: ["party", "music", "festival", "sport"] },
					summary: { type: "string" },
					sourceUrl: { type: "string" },
				},
				required: ["name", "datesLabel", "vibe", "summary"],
			},
		},
	},
	required: ["events"],
};

function parseAiEventsPayload(payload: unknown): Array<Partial<ResortEventExtract>> {
	if (!payload) return [];
	if (typeof payload === "string") {
		const jsonMatch = payload.match(/\{[\s\S]*\}|\[[\s\S]*]/);
		if (!jsonMatch) return [];
		try {
			return parseAiEventsPayload(JSON.parse(jsonMatch[0]));
		} catch {
			return [];
		}
	}
	if (Array.isArray(payload)) {
		return payload.filter((item) => item && typeof item === "object") as Array<
			Partial<ResortEventExtract>
		>;
	}
	const obj = asRecord(payload);
	if (!obj) return [];
	if (Array.isArray(obj.events)) {
		return obj.events.filter((item) => item && typeof item === "object") as Array<
			Partial<ResortEventExtract>
		>;
	}
	return [];
}

export async function extractEventsWithAi(
	ai: Ai | undefined,
	markdown: string,
	resortName: string,
	sourceUrl?: string,
	now = new Date(),
): Promise<ResortEventExtract[]> {
	if (!ai || !markdown.trim()) return [];
	const cleaned = stripMarkdownNoise(markdown).slice(0, 4500);
	if (!cleaned) return [];
	try {
		const res = (await (ai.run as Function)("@cf/meta/llama-3.3-70b-instruct-fp8-fast", {
			messages: [
				{
					role: "system",
					content:
						'Extract ONLY real named winter resort events: concerts, festivals, races, markets, or named après-ski nights. Return JSON {"events":[{"name":string,"datesLabel":string,"startDate":"YYYY-MM-DD","endDate":"YYYY-MM-DD","vibe":"party"|"music"|"festival"|"sport","summary":string,"sourceUrl":string}]}. Rules: name must be a human event title with at least 4 letters; summary <= 140 chars; include valid ISO startDate and endDate when the page states them; strip markdown, image syntax, URLs and HTML from name and summary; skip weather widgets, temperatures, forecasts, après-demain/demain/today/tomorrow labels; skip navigation, cookies, newsletters; skip downloadable PDFs, brochures, and program banners such as "Download the events and activities program"; skip bare date or date-range strings with no event title. If none, return {"events":[]}.',
				},
				{
					role: "user",
					content: `Resort: ${resortName}\nSource: ${sourceUrl || ""}\nToday: ${now.toISOString().slice(0, 10)}\n\n${cleaned}`,
				},
			],
			temperature: 0,
			max_tokens: 500,
			response_format: {
				type: "json_schema",
				json_schema: EVENTS_JSON_SCHEMA,
			},
		})) as { response?: unknown };
		return sanitizeResortEvents(parseAiEventsPayload(res?.response), sourceUrl, now);
	} catch {
		return [];
	}
}

export async function extractResortEvents(params: {
	ai?: Ai;
	markdown: string;
	resortName: string;
	sourceUrl?: string;
	now?: Date;
}): Promise<ResortEventExtract[]> {
	const now = params.now ?? new Date();
	const fromAi = await extractEventsWithAi(
		params.ai,
		params.markdown,
		params.resortName,
		params.sourceUrl,
		now,
	);
	if (fromAi.length > 0) return fromAi;
	return extractEventsFromText(params.markdown, params.sourceUrl, now);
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
