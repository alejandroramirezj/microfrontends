import { FALLBACK_RUM_SNAPSHOT } from "./snapshot";

interface Env {
	ASSETS: Fetcher;
	CF_ACCOUNT_ID: string;
	CF_ANALYTICS_TOKEN?: string;
}

interface SiteConfig {
	id: string;
	label: string;
	domain: string;
	favicon: string;
	accent: string;
	siteTags: string[];
}

const SITES: SiteConfig[] = [
	{
		id: "recetaspati",
		label: "Recetas Pati",
		domain: "recetaspati.com",
		favicon: "https://www.google.com/s2/favicons?domain=recetaspati.com&sz=64",
		accent: "#ff7849",
		siteTags: ["c83c881d41014cb1a89dd818a5936c5a"],
	},
	{
		id: "alerami",
		label: "Alerami",
		domain: "alerami.com",
		favicon: "https://www.google.com/s2/favicons?domain=alerami.com&sz=64",
		accent: "#38bdf8",
		siteTags: [
			"2dd30defdab34883b4627a50b46f4739",
			"04bd6f8360e14e9e84ea94fccefef0a4",
		],
	},
	{
		id: "perretex",
		label: "Perretex",
		domain: "perretex.com",
		favicon: "https://www.google.com/s2/favicons?domain=perretex.com&sz=64",
		accent: "#10b981",
		siteTags: ["6f3bb19c676f4fd6889792def9f40e59"],
	},
	{
		id: "regalos",
		label: "Regalos",
		domain: "regalos.pages.dev",
		favicon: "https://www.google.com/s2/favicons?domain=regalos.pages.dev&sz=64",
		accent: "#a855f7",
		siteTags: ["beaab1c15f314c7ca01f7de4db16935d"],
	},
	{
		id: "solar-pack",
		label: "Solar Pack",
		domain: "solar-pack.pages.dev",
		favicon:
			"https://www.google.com/s2/favicons?domain=solar-pack.pages.dev&sz=64",
		accent: "#eab308",
		siteTags: ["93947b889c5c4e9593cbe59c07215c7c"],
	},
	{
		id: "arcilla",
		label: "Arcilla",
		domain: "arcilla.pages.dev",
		favicon: "https://www.google.com/s2/favicons?domain=arcilla.pages.dev&sz=64",
		accent: "#f97316",
		siteTags: ["7e82d2d238e34ad0968017ba8a82e7a6"],
	},
	{
		id: "microfrontends",
		label: "Microfrontends",
		domain: "microfrontends-hub.pages.dev",
		favicon:
			"https://www.google.com/s2/favicons?domain=microfrontends-hub.pages.dev&sz=64",
		accent: "#6366f1",
		siteTags: ["078846871ca349238bc02240cbe886b9"],
	},
	{
		id: "sideprojects",
		label: "Sideprojects",
		domain: "sideprojects.pages.dev",
		favicon:
			"https://www.google.com/s2/favicons?domain=sideprojects.pages.dev&sz=64",
		accent: "#14b8a6",
		siteTags: ["f089f476db3e498bbed0f6cb5b70e529"],
	},
	{
		id: "projects",
		label: "Projects Hub",
		domain: "projects-hub-2as.pages.dev",
		favicon:
			"https://www.google.com/s2/favicons?domain=projects-hub-2as.pages.dev&sz=64",
		accent: "#e4e4e7",
		siteTags: ["39b878c7a91f47b786ac8fdcc468538a"],
	},
	{
		id: "clevergy-game",
		label: "Clevergy",
		domain: "clevergy-game.pages.dev",
		favicon:
			"https://www.google.com/s2/favicons?domain=clevergy-game.pages.dev&sz=64",
		accent: "#22c55e",
		siteTags: ["ae431c2fafe24fbea6c67db613ebda1f"],
	},
	{
		id: "universitaurio",
		label: "Universitaurio",
		domain: "universitaurio.pages.dev",
		favicon:
			"https://www.google.com/s2/favicons?domain=universitaurio.pages.dev&sz=64",
		accent: "#ec4899",
		siteTags: ["4e83f90955eb43c0bd34eb7c973b4e05"],
	},
	{
		id: "viajes",
		label: "Viajes",
		domain: "viajes-22u.pages.dev",
		favicon:
			"https://www.google.com/s2/favicons?domain=viajes-22u.pages.dev&sz=64",
		accent: "#06b6d4",
		siteTags: ["29c07e7979fb4727bbb4f6b49d300c26"],
	},
	{
		id: "laura32",
		label: "Laura 32",
		domain: "laura32.pages.dev",
		favicon: "https://www.google.com/s2/favicons?domain=laura32.pages.dev&sz=64",
		accent: "#f43f5e",
		siteTags: ["ebd5fe2de44b473f8ff3a675be57cbc5"],
	},
	{
		id: "onemessage",
		label: "OneMessage",
		domain: "onemessage.pages.dev",
		favicon:
			"https://www.google.com/s2/favicons?domain=onemessage.pages.dev&sz=64",
		accent: "#8b5cf6",
		siteTags: ["9840251bc2f2447ca5c1ac6ee11819bd"],
	},
];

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

function parsePeriodDays(raw: string | null): number {
	if (!raw) return 30;
	const clean = raw.trim().toLowerCase();
	if (clean === "7d" || clean === "7") return 7;
	if (clean === "14d" || clean === "14") return 14;
	if (clean === "30d" || clean === "30") return 30;
	if (clean === "90d" || clean === "90") return 90;
	const n = Number.parseInt(clean.replace(/[^0-9]/g, ""), 10);
	if (Number.isFinite(n) && n >= 2 && n <= 90) return n;
	return 30;
}

function resolveSites(siteParam: string | null): {
	isAll: boolean;
	selected: SiteConfig[];
} {
	const raw = (siteParam || "recetaspati").trim().toLowerCase();
	if (raw === "all" || raw === "todas" || raw === "*") {
		return { isAll: true, selected: SITES };
	}
	const parts = raw
		.split(",")
		.map((s) => s.trim())
		.filter(Boolean);
	const matched = SITES.filter(
		(s) =>
			parts.includes(s.id) ||
			parts.includes(s.domain) ||
			parts.includes(s.domain.replace(/\.com$|\.pages\.dev$/, "")),
	);
	if (matched.length === 0) {
		return { isAll: false, selected: [SITES[0]] };
	}
	return { isAll: matched.length === SITES.length, selected: matched };
}

interface DailyPoint {
	date: string;
	views: number;
	visits: number;
}

function buildDateRange(days: number, endDateStr?: string): string[] {
	const end = endDateStr ? new Date(`${endDateStr}T00:00:00Z`) : new Date();
	const out: string[] = [];
	for (let i = days - 1; i >= 0; i--) {
		const d = new Date(end.getTime() - i * 86400 * 1000);
		out.push(d.toISOString().slice(0, 10));
	}
	return out;
}

async function fetchLiveCloudflareRum(
	env: Env,
	siteTags: string[],
	days: number,
): Promise<Map<string, { views: number; visits: number }> | null> {
	if (!env.CF_ANALYTICS_TOKEN || !env.CF_ACCOUNT_ID) return null;

	const now = new Date();
	const start = new Date(now.getTime() - days * 86400 * 1000).toISOString();
	const end = now.toISOString();

	const query = `query ($accountTag: string!, $siteTags: [string!], $start: Time!, $end: Time!) {
		viewer {
			accounts(filter: { accountTag: $accountTag }) {
				rumPageloadEventsAdaptiveGroups(
					filter: {
						datetime_geq: $start
						datetime_leq: $end
						siteTag_in: $siteTags
						bot: 0
					}
					limit: 5000
					orderBy: [date_ASC]
				) {
					count
					sum { visits }
					dimensions { date }
				}
			}
		}
	}`;

	const res = await fetch("https://api.cloudflare.com/client/v4/graphql", {
		method: "POST",
		headers: {
			Authorization: `Bearer ${env.CF_ANALYTICS_TOKEN}`,
			"Content-Type": "application/json",
		},
		body: JSON.stringify({
			query,
			variables: {
				accountTag: env.CF_ACCOUNT_ID,
				siteTags,
				start,
				end,
			},
		}),
	});

	if (!res.ok) return null;
	const json = (await res.json()) as {
		data?: {
			viewer?: {
				accounts?: Array<{
					rumPageloadEventsAdaptiveGroups?: Array<{
						count: number;
						sum?: { visits?: number };
						dimensions?: { date?: string };
					}>;
				}>;
			};
		};
		errors?: unknown[];
	};

	if (json.errors?.length) return null;

	const rows =
		json.data?.viewer?.accounts?.[0]?.rumPageloadEventsAdaptiveGroups ?? [];
	const byDate = new Map<string, { views: number; visits: number }>();
	for (const row of rows) {
		const date = row.dimensions?.date;
		if (!date) continue;
		const prev = byDate.get(date) ?? { views: 0, visits: 0 };
		byDate.set(date, {
			views: prev.views + (row.count || 0),
			visits: prev.visits + (row.sum?.visits || 0),
		});
	}
	return byDate;
}

function readFallbackRum(
	siteTags: string[],
	days: number,
): { byDate: Map<string, { views: number; visits: number }>; latestDate: string } {
	const byDate = new Map<string, { views: number; visits: number }>();
	let latestDate = "2026-12-16";

	for (const tag of siteTags) {
		const entries = FALLBACK_RUM_SNAPSHOT[tag] ?? [];
		for (const [date, views, visits] of entries) {
			if (date > latestDate) latestDate = date;
			const prev = byDate.get(date) ?? { views: 0, visits: 0 };
			byDate.set(date, {
				views: prev.views + views,
				visits: prev.visits + visits,
			});
		}
	}

	// Keep only the last `days` dates
	const range = new Set(buildDateRange(days, latestDate));
	for (const key of Array.from(byDate.keys())) {
		if (!range.has(key)) byDate.delete(key);
	}
	return { byDate, latestDate };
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
		if (pathname === "/analytics") pathname = "/";
		else if (pathname.startsWith("/analytics/")) {
			pathname = pathname.slice("/analytics".length);
		}

		if (pathname === "/health") {
			return Response.json(
				{ ok: true, service: "mfe-analytics", liveToken: Boolean(env.CF_ANALYTICS_TOKEN) },
				{ headers: CORS_HEADERS },
			);
		}

		if (pathname === "/api/views") {
			const cacheKey = new Request(url.toString(), { method: "GET" });
			const cache = caches.default;
			const cached = await cache.match(cacheKey);
			if (cached) return withCors(cached);

			const days = parsePeriodDays(
				url.searchParams.get("period") || url.searchParams.get("days"),
			);
			const { isAll, selected } = resolveSites(
				url.searchParams.get("site") || url.searchParams.get("sites"),
			);
			const siteTags = selected.flatMap((s) => s.siteTags);

			let source: "cloudflare-live" | "cloudflare-snapshot" = "cloudflare-live";
			let byDate = await fetchLiveCloudflareRum(env, siteTags, days);
			let endDateStr: string | undefined;

			if (!byDate) {
				source = "cloudflare-snapshot";
				const fb = readFallbackRum(siteTags, days);
				byDate = fb.byDate;
				endDateStr = fb.latestDate;
			}

			const dates = buildDateRange(days, endDateStr);
			const series: DailyPoint[] = dates.map((date) => {
				const entry = byDate?.get(date);
				return {
					date,
					views: entry?.views ?? 0,
					visits: entry?.visits ?? 0,
				};
			});

			const totalViews = series.reduce((sum, p) => sum + p.views, 0);
			const totalVisits = series.reduce((sum, p) => sum + p.visits, 0);
			const peak = series.reduce(
				(max, p) => (p.views > max.views ? p : max),
				series[0] ?? { date: "", views: 0, visits: 0 },
			);

			// Compare second half vs first half of the period (based on unique visits) for trend badge
			const mid = Math.floor(series.length / 2);
			const firstHalf = series
				.slice(0, mid)
				.reduce((sum, p) => sum + p.visits, 0);
			const secondHalf = series
				.slice(mid)
				.reduce((sum, p) => sum + p.visits, 0);
			const trendPct =
				firstHalf > 0
					? Math.round(((secondHalf - firstHalf) / firstHalf) * 100)
					: null;

			const primary = selected[0];
			const payload = {
				source,
				site: isAll
					? {
							id: "all",
							label: "Todas las webs",
							domain: `${selected.length} sitios en Cloudflare`,
							favicon: null,
							favicons: selected.slice(0, 3).map((s) => ({
								id: s.id,
								domain: s.domain,
								favicon: s.favicon,
							})),
							accent: "#ff7849",
						}
					: selected.length === 1
						? {
								id: primary.id,
								label: primary.label,
								domain: primary.domain,
								favicon: primary.favicon,
								favicons: [
									{
										id: primary.id,
										domain: primary.domain,
										favicon: primary.favicon,
									},
								],
								accent: primary.accent,
							}
						: {
								id: selected.map((s) => s.id).join(","),
								label: selected.map((s) => s.label).join(" + "),
								domain: `${selected.length} sitios`,
								favicon: null,
								favicons: selected.slice(0, 3).map((s) => ({
									id: s.id,
									domain: s.domain,
									favicon: s.favicon,
								})),
								accent: primary.accent,
							},
				availableSites: [
					{ id: "recetaspati", label: "Recetas Pati", domain: "recetaspati.com" },
					{ id: "alerami", label: "Alerami", domain: "alerami.com" },
					{ id: "perretex", label: "Perretex", domain: "perretex.com" },
					{ id: "all", label: "Todas", domain: "all" },
				],
				period: `${days}d`,
				days,
				totalViews,
				totalVisits,
				avgDailyViews: Math.round(totalViews / Math.max(1, series.length)),
				peak,
				trendPct,
				series,
			};

			const res = Response.json(payload, {
				headers: {
					...CORS_HEADERS,
					"Cache-Control": "public, max-age=600, s-maxage=900",
				},
			});
			ctx.waitUntil(cache.put(cacheKey, res.clone()));
			return res;
		}

		const assetUrl = new URL(request.url);
		assetUrl.pathname = pathname;
		const assetRes = await env.ASSETS.fetch(new Request(assetUrl, request));
		return withCors(assetRes);
	},
};
