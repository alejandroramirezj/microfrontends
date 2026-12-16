interface Env {
	ASSETS: Fetcher;
}

interface ContributionDay {
	date: string;
	count: number;
	level: 0 | 1 | 2 | 3 | 4;
}

const CORS_HEADERS: Record<string, string> = {
	"Access-Control-Allow-Origin": "*",
	"Access-Control-Allow-Methods": "GET, OPTIONS",
	"Access-Control-Allow-Headers": "Content-Type",
};

function withCors(res: Response): Response {
	const headers = new Headers(res.headers);
	for (const [k, v] of Object.entries(CORS_HEADERS)) {
		headers.set(k, v);
	}
	return new Response(res.body, {
		status: res.status,
		statusText: res.statusText,
		headers,
	});
}

function parseGitHubContributionsHtml(html: string): {
	total: number;
	contributions: ContributionDay[];
} | null {
	const totalMatch = html.match(
		/([0-9,]+)\s+contributions\s+in\s+the\s+last\s+year/i,
	);
	const total = totalMatch ? Number(totalMatch[1].replace(/,/g, "")) : 0;

	const tooltipCounts = new Map<string, number>();
	const tipRegex = /<tool-tip[^>]*for="([^"]+)"[^>]*>([\s\S]*?)<\/tool-tip>/gi;
	let tipMatch: RegExpExecArray | null;
	while ((tipMatch = tipRegex.exec(html)) !== null) {
		const forId = tipMatch[1];
		const text = tipMatch[2].replace(/<[^>]+>/g, "").trim();
		const numMatch = text.match(/^(\d+)\s+contribution/i);
		tooltipCounts.set(forId, numMatch ? Number(numMatch[1]) : 0);
	}

	const days: ContributionDay[] = [];
	const tdRegex = /<td\b([^>]*data-date="(\d{4}-\d{2}-\d{2})"[^>]*)>/gi;
	let tdMatch: RegExpExecArray | null;
	while ((tdMatch = tdRegex.exec(html)) !== null) {
		const attrs = tdMatch[1];
		const date = tdMatch[2];
		const levelMatch = attrs.match(/data-level="(\d)"/);
		const idMatch = attrs.match(/id="([^"]+)"/);
		const level = (
			levelMatch ? Math.min(4, Math.max(0, Number(levelMatch[1]))) : 0
		) as 0 | 1 | 2 | 3 | 4;
		const id = idMatch ? idMatch[1] : "";
		const count = id && tooltipCounts.has(id) ? tooltipCounts.get(id)! : level;
		days.push({ date, count, level });
	}

	if (days.length === 0) return null;

	days.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));

	const computedTotal =
		total > 0 ? total : days.reduce((acc, item) => acc + item.count, 0);

	return { total: computedTotal, contributions: days };
}

function computeStats(days: ContributionDay[]) {
	let activeDays = 0;
	let longestStreak = 0;
	let running = 0;
	let bestDay: ContributionDay | null = null;

	for (const d of days) {
		const active = d.count > 0 || d.level > 0;
		if (active) {
			activeDays++;
			running++;
			if (running > longestStreak) longestStreak = running;
			if (!bestDay || d.count > bestDay.count) bestDay = d;
		} else {
			running = 0;
		}
	}

	// Current streak (allowing today to be 0 if yesterday was active)
	let currentStreak = 0;
	for (let i = days.length - 1; i >= 0; i--) {
		const d = days[i];
		const active = d.count > 0 || d.level > 0;
		if (active) {
			currentStreak++;
		} else if (i === days.length - 1) {
			continue;
		} else {
			break;
		}
	}

	return { activeDays, currentStreak, longestStreak, bestDay };
}

export default {
	async fetch(
		request: Request,
		env: Env,
		ctx: ExecutionContext,
	): Promise<Response> {
		if (request.method === "OPTIONS") {
			return new Response(null, { status: 204, headers: CORS_HEADERS });
		}

		const url = new URL(request.url);
		let pathname = url.pathname;
		if (pathname === "/github-activity") pathname = "/";
		else if (pathname.startsWith("/github-activity/")) {
			pathname = pathname.slice("/github-activity".length);
		}

		if (pathname === "/health") {
			return Response.json(
				{ ok: true, service: "mfe-github-activity" },
				{ headers: CORS_HEADERS },
			);
		}

		if (pathname === "/api/contributions" && request.method === "GET") {
			const username = (
				url.searchParams.get("user") || "alejandroramirezj"
			).replace(/[^a-zA-Z0-9-]/g, "");

			if (!username) {
				return Response.json(
					{ error: "Usuario inválido" },
					{ status: 400, headers: CORS_HEADERS },
				);
			}

			const cacheKey = new Request(url.toString(), { method: "GET" });
			const cache = caches.default;
			const cached = await cache.match(cacheKey);
			if (cached) return withCors(cached);

			let total = 0;
			let contributions: ContributionDay[] = [];
			let source = "github-live";

			// 1. Live official GitHub contributions HTML
			try {
				const ghRes = await fetch(
					`https://github.com/users/${username}/contributions`,
					{
						headers: {
							"User-Agent": "Mozilla/5.0 (compatible; microfrontends/1.0)",
							Accept: "text/html",
						},
					},
				);
				if (ghRes.ok) {
					const html = await ghRes.text();
					const parsed = parseGitHubContributionsHtml(html);
					if (parsed) {
						total = parsed.total;
						contributions = parsed.contributions;
					}
				}
			} catch {
				// fallback below
			}

			// 2. Fallback: public jogruber API
			if (contributions.length === 0) {
				try {
					const pubRes = await fetch(
						`https://github-contributions-api.jogruber.de/v4/${username}?y=last`,
						{ headers: { "User-Agent": "microfrontends/1.0" } },
					);
					if (pubRes.ok) {
						const data = (await pubRes.json()) as {
							total?: Record<string, number>;
							contributions?: ContributionDay[];
						};
						contributions = data.contributions ?? [];
						total =
							data.total?.lastYear ??
							contributions.reduce((acc, d) => acc + (d.count || 0), 0);
						source = "jogruber-fallback";
					}
				} catch {
					// ignore
				}
			}

			if (contributions.length === 0) {
				return Response.json(
					{ error: "GitHub contributions unavailable" },
					{ status: 502, headers: CORS_HEADERS },
				);
			}

			const stats = computeStats(contributions);
			const res = Response.json(
				{
					username,
					source,
					total,
					...stats,
					contributions,
				},
				{
					headers: {
						...CORS_HEADERS,
						"Cache-Control": "public, max-age=1800, s-maxage=3600",
					},
				},
			);
			ctx.waitUntil(cache.put(cacheKey, res.clone()));
			return res;
		}

		const assetUrl = new URL(request.url);
		assetUrl.pathname = pathname;
		const assetRes = await env.ASSETS.fetch(new Request(assetUrl, request));
		return withCors(assetRes);
	},
};
