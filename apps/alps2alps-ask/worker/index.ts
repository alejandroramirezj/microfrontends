import type { ChatTurn, PlannerIntent, TripState } from "./ai";
import {
	type TripOptionCard,
	buildTripOptionCard,
	fetchSkiPassPrice,
	lookupLiveResort,
	quoteRouteOnly,
	refreshCatalogEventsCache,
	refreshCatalogFirecrawlCache,
	refreshResortEventsCache,
	refreshSkiPassCache,
	resolveArrivalAirportLive,
	fetchAccommodations,
	fetchRentalShops,
} from "./apis";
import {
	createTripDossier,
	parseChatBody,
	runChatPlanner,
	runDefaultPlan,
} from "./chat";
import type { ApiProgressEvent } from "./progress";
import { RESORTS_CATALOG, findCatalogResort } from "./resorts";
import { apiError, langFromRequest, parseLang } from "./i18n";
import { resolveResortMedia } from "./media";
import { parseOptionalNumber, resolveTransferRoute } from "./route";
import { slopeProfileFor } from "./slopes";
import { attachHonestTradeoffs } from "./tradeoffs";

export interface Env {
	ASSETS: Fetcher;
	AI?: Ai;
	SERPAPI_API_KEY?: string;
	FIRECRAWL_API_KEY?: string;
	ALPS2ALPS_TRIPS?: KVNamespace;
}

interface TripVote {
	name: string;
	choice: string;
	votedAt: string;
}

interface StoredTripDossier {
	id: string;
	mode: "single" | "compare";
	lang: "es" | "en";
	verdict: string;
	trips: TripOptionCard[];
	createdAt: string;
	lastQuotedAt: string;
	deadlineAt: string;
	votes: TripVote[];
}

function escapeHtmlAttr(input: string): string {
	return input
		.replace(/&/g, "&amp;")
		.replace(/"/g, "&quot;")
		.replace(/</g, "&lt;")
		.replace(/>/g, "&gt;");
}

const CORS_HEADERS: Record<string, string> = {
	"Access-Control-Allow-Origin": "*",
	"Access-Control-Allow-Methods": "GET, POST, OPTIONS",
	"Access-Control-Allow-Headers": "Content-Type, Accept",
	"Cross-Origin-Resource-Policy": "cross-origin",
	"X-Content-Type-Options": "nosniff",
};

const RATE_WINDOW_MS = 60 * 60 * 1000;
const RATE_LIMIT_MAX = 25;
const ipHits = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(ip: string): boolean {
	const now = Date.now();
	const entry = ipHits.get(ip);
	if (!entry || now > entry.resetAt) {
		ipHits.set(ip, { count: 1, resetAt: now + RATE_WINDOW_MS });
		return true;
	}
	if (entry.count >= RATE_LIMIT_MAX) return false;
	entry.count += 1;
	return true;
}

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

function wantsSse(request: Request, url: URL): boolean {
	if (url.searchParams.get("stream") === "1") return true;
	const accept = request.headers.get("Accept") || "";
	return accept.includes("text/event-stream");
}

function sseEncode(event: string, data: unknown): Uint8Array {
	return new TextEncoder().encode(
		`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`,
	);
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
		if (pathname === "/alps2alps-ask") pathname = "/";
		else if (pathname.startsWith("/alps2alps-ask/")) {
			pathname = pathname.slice("/alps2alps-ask".length);
		}

		if (pathname === "/health") {
			return Response.json(
				{
					ok: true,
					service: "mfe-alps2alps-ask",
					serpApiEnabled: Boolean(env.SERPAPI_API_KEY?.trim()),
					firecrawlEnabled: Boolean(env.FIRECRAWL_API_KEY?.trim()),
				},
				{ headers: CORS_HEADERS },
			);
		}

		if (pathname === "/api/resorts/catalog" && request.method === "GET") {
			const lang = langFromRequest(request, url);
			const resorts = RESORTS_CATALOG.map((resort) => {
				const profile = slopeProfileFor(
					resort.id,
					resort.elevationM,
					resort.pisteKm,
				);
				return {
					id: resort.id,
					name: resort.name,
					country: resort.country[lang],
					region: resort.region,
					airportCode: resort.airportCode,
					airportName: resort.airportName,
					approxTransferMin: resort.approxTransferMin,
					pisteKm:
						resort.pisteKm ||
						profile.greenKm +
							profile.blueKm +
							profile.redKm +
							profile.blackKm,
					minElevationM: profile.minElevationM,
					maxElevationM: profile.maxElevationM,
					lifts: profile.lifts,
					slopes: {
						greenKm: profile.greenKm,
						blueKm: profile.blueKm,
						redKm: profile.redKm,
						blackKm: profile.blackKm,
					},
					beginnerScore: profile.beginnerScore,
					apresSkiScore: resort.apresSki,
					apresSkiSpots: resort.apresSkiSpots,
					highlight: resort.highlights[lang],
				};
			});
			return Response.json(
				{ resorts, total: resorts.length },
				{
					headers: {
						...CORS_HEADERS,
						"Cache-Control": "public, max-age=3600",
					},
				},
			);
		}

		if (pathname === "/api/resort-media" && request.method === "GET") {
			const lang = langFromRequest(request, url);
			const resort = (url.searchParams.get("resort") || "").trim();
			const country = (url.searchParams.get("country") || "").trim();
			const slug = (url.searchParams.get("slug") || "").trim();
			if (!resort) {
				return Response.json(
					{ error: apiError(lang, "missingQuoteParams") },
					{ status: 400, headers: CORS_HEADERS },
				);
			}
			const media = await resolveResortMedia({
				resort,
				country,
				slug: slug || resort,
				kv: env.ALPS2ALPS_TRIPS,
				ctx,
			});
			return Response.json(media, {
				headers: {
					...CORS_HEADERS,
					"Cache-Control":
						media.photos.length > 0
							? "public, max-age=86400"
							: "no-store",
				},
			});
		}

		if (pathname === "/api/route" && request.method === "GET") {
			const lang = langFromRequest(request, url);
			const airport = (url.searchParams.get("airport") || "").trim();
			const resort = (url.searchParams.get("resort") || "").trim();
			if (!airport || !resort) {
				return Response.json(
					{ error: apiError(lang, "missingQuoteParams") },
					{ status: 400, headers: CORS_HEADERS },
				);
			}
			const route = await resolveTransferRoute({
				airport,
				resort,
				airportLat: parseOptionalNumber(url.searchParams.get("airportLat")),
				airportLon: parseOptionalNumber(url.searchParams.get("airportLon")),
				resortLat: parseOptionalNumber(url.searchParams.get("resortLat")),
				resortLon: parseOptionalNumber(url.searchParams.get("resortLon")),
				durationMinutes: parseOptionalNumber(url.searchParams.get("duration")),
				distanceKm: parseOptionalNumber(url.searchParams.get("distance")),
				kv: env.ALPS2ALPS_TRIPS,
				ctx,
			});
			if (!route) {
				return Response.json(
					{ error: apiError(lang, "resortNotFound") },
					{ status: 404, headers: CORS_HEADERS },
				);
			}
			return Response.json(route, {
				headers: {
					...CORS_HEADERS,
					"Cache-Control": route.cached
						? "public, max-age=86400"
						: "public, max-age=300",
				},
			});
		}

		if (pathname === "/api/plan/default" && request.method === "GET") {
			const lang = langFromRequest(request, url);
			const cacheKey = `default-plan:v1:${lang}`;
			const STALE_MS = 3 * 3600 * 1000;
			const TTL_SEC = 6 * 3600;

			if (env.ALPS2ALPS_TRIPS) {
				try {
					const raw = await env.ALPS2ALPS_TRIPS.get(cacheKey);
					if (raw) {
						const entry = JSON.parse(raw) as {
							savedAt?: number;
							result?: unknown;
						};
						if (entry.result) {
							if (!entry.savedAt || Date.now() - entry.savedAt > STALE_MS) {
								ctx.waitUntil(
									runDefaultPlan({ lang, env, ctx })
										.then((fresh) => {
											if (fresh.trips?.length) {
												return env.ALPS2ALPS_TRIPS!.put(
													cacheKey,
													JSON.stringify({
														savedAt: Date.now(),
														result: fresh,
													}),
													{ expirationTtl: TTL_SEC },
												);
											}
										})
										.catch(() => undefined),
								);
							}
							return Response.json(entry.result, {
								headers: {
									...CORS_HEADERS,
									"Cache-Control":
										"public, max-age=300, stale-while-revalidate=3600",
									"X-Cache": "HIT",
								},
							});
						}
					}
				} catch {
					// ignore corrupt cache entry
				}
			}

			const result = await runDefaultPlan({ lang, env, ctx });
			if (env.ALPS2ALPS_TRIPS && result.trips?.length) {
				ctx.waitUntil(
					env.ALPS2ALPS_TRIPS.put(
						cacheKey,
						JSON.stringify({ savedAt: Date.now(), result }),
						{ expirationTtl: TTL_SEC },
					).catch(() => undefined),
				);
			}
			return Response.json(result, {
				headers: {
					...CORS_HEADERS,
					"Cache-Control":
						"public, max-age=300, stale-while-revalidate=3600",
					"X-Cache": "MISS",
				},
			});
		}

		if (pathname === "/api/accommodations" && request.method === "GET") {
			const resortId = Number.parseInt(url.searchParams.get("resort_id") || "", 10);
			const q = (url.searchParams.get("q") || "Hotel").trim();
			const lang = langFromRequest(request, url);
			if (!Number.isFinite(resortId) || resortId <= 0 || q.length < 2) {
				return Response.json(
					{ error: apiError(lang, "missingQuoteParams") },
					{ status: 400, headers: CORS_HEADERS },
				);
			}
			const data = await fetchAccommodations({ resortId, query: q, ctx });
			return Response.json(
				{ data, total: data.length },
				{ headers: { ...CORS_HEADERS, "Cache-Control": "no-store" } },
			);
		}

		if (pathname === "/api/shops" && request.method === "GET") {
			const rentalResortId = Number.parseInt(
				url.searchParams.get("resort_id") || "",
				10,
			);
			const lang = langFromRequest(request, url);
			if (!Number.isFinite(rentalResortId) || rentalResortId <= 0) {
				return Response.json(
					{ error: apiError(lang, "missingQuoteParams") },
					{ status: 400, headers: CORS_HEADERS },
				);
			}
			const shops = await fetchRentalShops({ rentalResortId, ctx });
			return Response.json(shops, {
				headers: { ...CORS_HEADERS, "Cache-Control": "no-store" },
			});
		}

		if (pathname === "/api/chat" && request.method === "POST") {
			let body: {
				query?: string;
				lang?: string;
				origin?: string;
				arrivalAirport?: string;
				sessionId?: string;
				history?: ChatTurn[];
				tripState?: TripState;
				intent?: PlannerIntent;
			};
			try {
				body = (await request.json()) as typeof body;
			} catch {
				const lang = langFromRequest(request, url);
				return Response.json(
					{ error: apiError(lang, "invalidJson") },
					{ status: 400, headers: CORS_HEADERS },
				);
			}

			const lang = parseLang(body.lang);
			const clientIp =
				request.headers.get("CF-Connecting-IP") ||
				request.headers.get("X-Forwarded-For") ||
				"anon";
			if (!checkRateLimit(clientIp)) {
				return Response.json(
					{ error: apiError(lang, "rateLimit") },
					{ status: 429, headers: CORS_HEADERS },
				);
			}

			const parsed = parseChatBody(body);
			if ("error" in parsed) {
				return Response.json(
					{ error: parsed.error },
					{ status: 400, headers: CORS_HEADERS },
				);
			}

			const originBase = url.origin;

			if (wantsSse(request, url)) {
				const stream = new TransformStream();
				const writer = stream.writable.getWriter();
				const send = async (event: string, data: unknown) => {
					await writer.write(sseEncode(event, data));
				};
				ctx.waitUntil(
					(async () => {
						try {
							const result = await runChatPlanner({
								...parsed,
								env,
								ctx,
								originBase,
								onProgress: async (progress: ApiProgressEvent) => {
									await send("status", progress);
								},
							});
							await send("result", result);
						} catch (err) {
							await send("error", {
								error:
									err instanceof Error
										? err.message
										: apiError(parsed.lang, "streamFailed"),
							});
						} finally {
							await writer.close();
						}
					})(),
				);
				return new Response(stream.readable, {
					headers: {
						...CORS_HEADERS,
						"Content-Type": "text/event-stream; charset=utf-8",
						"Cache-Control": "no-store",
						Connection: "keep-alive",
					},
				});
			}

			const result = await runChatPlanner({
				...parsed,
				env,
				ctx,
				originBase,
			});
			return Response.json(result, {
				headers: {
					...CORS_HEADERS,
					"Cache-Control": "no-store",
				},
			});
		}

		if (pathname === "/api/quote" && request.method === "GET") {
			const from = url.searchParams.get("from") || "";
			const to = url.searchParams.get("to") || "";
			const start = url.searchParams.get("start") || "";
			const end = url.searchParams.get("end") || "";
			const pax = Math.max(
				1,
				Math.min(16, Number.parseInt(url.searchParams.get("pax") || "5", 10) || 5),
			);
			const lang = langFromRequest(request, url);
			if (!from || !to || !/^\d{4}-\d{2}-\d{2}$/.test(start) || !/^\d{4}-\d{2}-\d{2}$/.test(end)) {
				return Response.json(
					{ error: apiError(lang, "missingQuoteParams") },
					{ status: 400, headers: CORS_HEADERS },
				);
			}
			const airport = await resolveArrivalAirportLive(from, ctx);
			const resort =
				(await lookupLiveResort(to, airport, ctx)) ||
				findCatalogResort(to);
			if (!resort) {
				return Response.json(
					{ error: apiError(lang, "resortNotFound") },
					{ status: 404, headers: CORS_HEADERS },
				);
			}
			const quoted = await quoteRouteOnly({
				resort,
				arrivalAirport: airport,
				startDate: start,
				endDate: end,
				groupSize: pax,
				sessionId: url.searchParams.get("sessionId") || "quote",
				lang,
				ctx,
			});
			return Response.json(quoted, {
				headers: { ...CORS_HEADERS, "Cache-Control": "no-store" },
			});
		}

		if (pathname === "/api/skipass" && request.method === "GET") {
			const resortName = url.searchParams.get("resort") || "";
			const resort = findCatalogResort(resortName);
			const lang = langFromRequest(request, url);
			if (!resort) {
				return Response.json(
					{ error: apiError(lang, "resortNotFound") },
					{ status: 404, headers: CORS_HEADERS },
				);
			}
			const quote = await fetchSkiPassPrice({
				resort,
				lang,
				apiKey: env.FIRECRAWL_API_KEY,
				kv: env.ALPS2ALPS_TRIPS,
				ctx,
				ai: env.AI,
			});
			return Response.json(quote, {
				headers: { ...CORS_HEADERS, "Cache-Control": "no-store" },
			});
		}

		if (pathname === "/api/skipass/refresh" && request.method === "POST") {
			let body: { resort?: string } = {};
			try {
				body = (await request.json()) as typeof body;
			} catch {
				body = {};
			}
			const resortName =
				body.resort || url.searchParams.get("resort") || "";
			const resort = findCatalogResort(resortName);
			const lang = langFromRequest(request, url);
			if (!resort) {
				return Response.json(
					{ error: apiError(lang, "resortNotFound") },
					{ status: 404, headers: CORS_HEADERS },
				);
			}
			const refreshed = await refreshSkiPassCache({
				resort,
				apiKey: env.FIRECRAWL_API_KEY,
				kv: env.ALPS2ALPS_TRIPS,
				ai: env.AI,
			});
			return Response.json(
				{
					...refreshed.quote,
					ok: refreshed.ok,
					status: refreshed.status,
					error: refreshed.error,
				},
				{
					status: refreshed.ok ? 200 : refreshed.status >= 400 ? refreshed.status : 502,
					headers: CORS_HEADERS,
				},
			);
		}

		if (pathname === "/api/events/refresh" && request.method === "POST") {
			let body: { resort?: string } = {};
			try {
				body = (await request.json()) as typeof body;
			} catch {
				body = {};
			}
			const resortName = body.resort || url.searchParams.get("resort") || "";
			if (resortName) {
				const resort = findCatalogResort(resortName);
				const lang = langFromRequest(request, url);
				if (!resort) {
					return Response.json(
						{ error: apiError(lang, "resortNotFound") },
						{ status: 404, headers: CORS_HEADERS },
					);
				}
				const refreshed = await refreshResortEventsCache({
					resort,
					apiKey: env.FIRECRAWL_API_KEY,
					kv: env.ALPS2ALPS_TRIPS,
					ai: env.AI,
				});
				return Response.json(
					{
						ok: refreshed.ok,
						status: refreshed.status,
						error: refreshed.error,
						resortId: resort.id,
						count: refreshed.count,
						events: refreshed.events,
					},
					{
						status: refreshed.ok ? 200 : refreshed.status >= 400 ? refreshed.status : 502,
						headers: CORS_HEADERS,
					},
				);
			}
			const catalog = await refreshCatalogEventsCache({
				resorts: RESORTS_CATALOG,
				apiKey: env.FIRECRAWL_API_KEY,
				kv: env.ALPS2ALPS_TRIPS,
				ai: env.AI,
			});
			return Response.json(catalog, {
				status: catalog.ok ? 200 : 502,
				headers: CORS_HEADERS,
			});
		}

		if (pathname === "/api/trips" && request.method === "POST") {
			let body: {
				mode?: "single" | "compare";
				lang?: string;
				verdict?: string;
				trips?: TripOptionCard[];
				deadlineHours?: number;
			};
			try {
				body = (await request.json()) as typeof body;
			} catch {
				const lang = langFromRequest(request, url);
				return Response.json(
					{ error: apiError(lang, "invalidJson") },
					{ status: 400, headers: CORS_HEADERS },
				);
			}
			const lang = parseLang(body.lang);
			if (!env.ALPS2ALPS_TRIPS) {
				return Response.json(
					{ error: apiError(lang, "storageMissing") },
					{ status: 503, headers: CORS_HEADERS },
				);
			}
			const trips = Array.isArray(body.trips) ? body.trips.slice(0, 3) : [];
			if (trips.length === 0) {
				return Response.json(
					{ error: apiError(lang, "missingTrips") },
					{ status: 400, headers: CORS_HEADERS },
				);
			}

			try {
				const created = await createTripDossier({
					kv: env.ALPS2ALPS_TRIPS,
					originBase: url.origin,
					mode: body.mode === "compare" && trips.length > 1 ? "compare" : "single",
					lang,
					verdict:
						typeof body.verdict === "string" ? body.verdict.slice(0, 600) : "",
					trips,
					deadlineHours: body.deadlineHours,
				});
				const raw = await env.ALPS2ALPS_TRIPS.get(`trip:${created.id}`);
				return Response.json(
					{ id: created.id, url: created.url, dossier: raw ? JSON.parse(raw) : null },
					{ headers: CORS_HEADERS },
				);
			} catch {
				return Response.json(
					{ error: apiError(lang, "dossierCreateFailed") },
					{ status: 500, headers: CORS_HEADERS },
				);
			}
		}

		const tripApiMatch = pathname.match(/^\/api\/trips\/([a-z0-9-]+)(\/(vote|refresh))?$/i);
		if (tripApiMatch) {
			const id = tripApiMatch[1];
			const subAction = tripApiMatch[3];
			const reqLang = langFromRequest(request, url);
			if (!env.ALPS2ALPS_TRIPS) {
				return Response.json(
					{ error: apiError(reqLang, "kvUnavailable") },
					{ status: 503, headers: CORS_HEADERS },
				);
			}
			const raw = await env.ALPS2ALPS_TRIPS.get(`trip:${id}`);
			if (!raw) {
				return Response.json(
					{ error: apiError(reqLang, "dossierMissing") },
					{ status: 404, headers: CORS_HEADERS },
				);
			}
			const dossier = JSON.parse(raw) as StoredTripDossier;

			if (!subAction && request.method === "GET") {
				return Response.json(dossier, { headers: CORS_HEADERS });
			}

			if (subAction === "vote" && request.method === "POST") {
				const voteBody = (await request.json().catch(() => ({}))) as {
					name?: string;
					choice?: string;
				};
				const name = (voteBody.name || "").trim().slice(0, 32);
				const choice = (voteBody.choice || "").trim().slice(0, 32);
				if (!name || !choice) {
					return Response.json(
						{ error: apiError(dossier.lang, "voteRequired") },
						{ status: 400, headers: CORS_HEADERS },
					);
				}
				const normName = name.toLowerCase();
				const nextVotes = [
					...dossier.votes.filter((v) => v.name.toLowerCase() !== normName),
					{ name, choice, votedAt: new Date().toISOString() },
				].slice(-24);
				dossier.votes = nextVotes;
				await env.ALPS2ALPS_TRIPS.put(`trip:${id}`, JSON.stringify(dossier), {
					expirationTtl: 14 * 24 * 3600,
				});
				return Response.json(dossier, { headers: CORS_HEADERS });
			}

			if (subAction === "refresh" && request.method === "POST") {
				const refreshed = await Promise.all(
					dossier.trips.map(async (prev) => {
						const airport = await resolveArrivalAirportLive(
							prev.airportCode,
							ctx,
						);
						const resort =
							(await lookupLiveResort(prev.resortName, airport, ctx)) ||
							RESORTS_CATALOG.find((r) => r.id === prev.resortId);
						if (!resort) return prev;
						const fresh = await buildTripOptionCard({
							resort,
							origin: prev.originLabel,
							arrivalAirport: airport,
							startDate: prev.startDate,
							endDate: prev.endDate,
							nights: prev.nights,
							skiDays: prev.skiDays,
							groupSize: prev.groupSize,
							sessionId: `dossier-${id}`,
							lang: dossier.lang,
							serpApiKey: env.SERPAPI_API_KEY,
							firecrawlApiKey: env.FIRECRAWL_API_KEY,
							kv: env.ALPS2ALPS_TRIPS,
							ctx,
							ai: env.AI,
						});
						return {
							...fresh,
							recommended: prev.recommended,
							badgeLabel: prev.badgeLabel,
						};
					}),
				);
				dossier.trips = attachHonestTradeoffs(refreshed, dossier.lang);
				dossier.lastQuotedAt = new Date().toISOString();
				await env.ALPS2ALPS_TRIPS.put(`trip:${id}`, JSON.stringify(dossier), {
					expirationTtl: 14 * 24 * 3600,
				});
				return Response.json(dossier, { headers: CORS_HEADERS });
			}
		}

		const tripPageMatch = pathname.match(/^\/trip\/([a-z0-9-]+)$/i);
		if (tripPageMatch && request.method === "GET") {
			const id = tripPageMatch[1];
			const assetUrl = new URL(request.url);
			assetUrl.pathname = "/";
			const htmlRes = await env.ASSETS.fetch(new Request(assetUrl, { method: "GET" }));
			let html = (await htmlRes.text()).replace(/(src|href)="\.\/assets\//g, '$1="/assets/');

			if (env.ALPS2ALPS_TRIPS) {
				const raw = await env.ALPS2ALPS_TRIPS.get(`trip:${id}`);
				if (raw) {
					const dossier = JSON.parse(raw) as StoredTripDossier;
					const first = dossier.trips[0];
					if (first) {
						const transferPp =
							first.transfer.totalPriceEur !== null
								? first.transfer.totalPriceEur / Math.max(1, first.groupSize)
								: 0;
						const verifiedPp =
							transferPp + (first.rental.pricePerPersonEur ?? 0);

						const isEn = dossier.lang === "en";
						const ogTitle =
							dossier.mode === "compare"
								? isEn
									? `Alps vote (${first.startDate} → ${first.endDate}) · ${dossier.trips.map((t) => t.resortName).join(" vs ")}`
									: `Votación Alpes (${first.startDate} → ${first.endDate}) · ${dossier.trips.map((t) => t.resortName).join(" vs ")}`
								: isEn
									? `${first.resortName} ski trip · €${verifiedPp.toFixed(2)}/person Alps2Alps (${first.groupSize} friends)`
									: `Escapada a ${first.resortName} · ${verifiedPp.toFixed(2)} €/persona Alps2Alps (${first.groupSize} amigos)`;
						const ogDesc =
							dossier.mode === "compare"
								? isEn
									? `Compare live Alps2Alps transfer and rental prices plus the next 7 days snow forecast, then vote for your resort.`
									: `Compara precios reales de transfer Alps2Alps, alquiler y nieve en vivo, y vota tu estación favorita.`
								: isEn
									? `Alps2Alps transfer, ski rental, next 7 days snow forecast (${first.snow.snow7dCm ?? 0} cm) and group confirmation.`
									: `Transfer Alps2Alps, alquiler de esquís, nieve en vivo (${first.snow.snow7dCm ?? 0} cm, previsión próximos 7 días) y confirmación del grupo.`;
						const ogTags = `
    <meta property="og:type" content="website" />
    <meta property="og:title" content="${escapeHtmlAttr(ogTitle)}" />
    <meta property="og:description" content="${escapeHtmlAttr(ogDesc)}" />
    <meta property="og:image" content="${escapeHtmlAttr(first.photoUrl)}" />
    <meta name="twitter:card" content="summary_large_image" />`;
						html = html
							.replace(/<title>[\s\S]*?<\/title>/, `<title>${escapeHtmlAttr(ogTitle)}</title>${ogTags}`);
					}
				}
			}

			return new Response(html, {
				headers: {
					...CORS_HEADERS,
					"Content-Type": "text/html; charset=utf-8",
					"Cache-Control": "no-store",
				},
			});
		}

		const assetUrl = new URL(request.url);
		assetUrl.pathname = pathname;
		const assetRes = await env.ASSETS.fetch(new Request(assetUrl, request));
		const corsRes = withCors(assetRes);
		if (corsRes.ok) {
			const headers = new Headers(corsRes.headers);
			if (pathname.startsWith("/assets/")) {
				headers.set("Cache-Control", "public, max-age=31536000, immutable");
			} else if (pathname === "/maplibre-gl-worker.mjs") {
				headers.set(
					"Cache-Control",
					"public, max-age=86400, stale-while-revalidate=604800",
				);
			} else if (pathname === "/widget.js") {
				headers.set(
					"Cache-Control",
					"public, max-age=300, stale-while-revalidate=3600",
				);
			}
			return new Response(corsRes.body, {
				status: corsRes.status,
				statusText: corsRes.statusText,
				headers,
			});
		}
		return corsRes;
	},

	async scheduled(
		_controller: ScheduledController,
		env: Env,
		ctx: ExecutionContext,
	): Promise<void> {
		ctx.waitUntil(
			refreshCatalogFirecrawlCache({
				resorts: RESORTS_CATALOG,
				apiKey: env.FIRECRAWL_API_KEY,
				kv: env.ALPS2ALPS_TRIPS,
				ai: env.AI,
			}).then((result) => {
				console.log(
					JSON.stringify({
						event: "skipass_weekly_refresh",
						ok: result.ok,
						status: result.status,
						warmed: result.warmed,
						failed: result.failed,
						error: result.error,
					}),
				);
			}),
		);
	},
};
