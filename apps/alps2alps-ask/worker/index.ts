import {
	type ChatTurn,
	type TripState,
	rankTripsAndBuildVerdict,
	runPlannerExtraction,
} from "./ai";
import { type TripOptionCard, buildTripOptionCard } from "./apis";
import { RESORTS_CATALOG } from "./resorts";

export interface Env {
	ASSETS: Fetcher;
	AI?: Ai;
	SERPAPI_API_KEY?: string;
	ALPS2ALPS_TRIPS?: KVNamespace;
}

interface TripVote {
	name: string;
	choice: string; // "in" | "maybe" | resortId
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
	"Access-Control-Allow-Headers": "Content-Type",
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

function daysBetween(startIso: string, endIso: string): number {
	const a = Date.parse(`${startIso}T12:00:00Z`);
	const b = Date.parse(`${endIso}T12:00:00Z`);
	if (Number.isNaN(a) || Number.isNaN(b) || b <= a) return 4;
	return Math.max(1, Math.min(14, Math.round((b - a) / 86400000)));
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
				},
				{ headers: CORS_HEADERS },
			);
		}

		if (pathname === "/api/chat" && request.method === "POST") {
			const clientIp =
				request.headers.get("CF-Connecting-IP") ||
				request.headers.get("X-Forwarded-For") ||
				"anon";
			if (!checkRateLimit(clientIp)) {
				return Response.json(
					{
						error:
							"Has alcanzado el límite temporal de consultas. Prueba en unos minutos.",
					},
					{ status: 429, headers: CORS_HEADERS },
				);
			}

			let body: {
				query?: string;
				lang?: string;
				origin?: string;
				sessionId?: string;
				history?: ChatTurn[];
				tripState?: TripState;
			};
			try {
				body = (await request.json()) as typeof body;
			} catch {
				return Response.json(
					{ error: "JSON inválido" },
					{ status: 400, headers: CORS_HEADERS },
				);
			}

			const query =
				typeof body.query === "string" ? body.query.trim().slice(0, 600) : "";
			if (!query) {
				return Response.json(
					{ error: "Escribe tu consulta de escapada a los Alpes" },
					{ status: 400, headers: CORS_HEADERS },
				);
			}

			const lang: "es" | "en" = body.lang?.toLowerCase().startsWith("en")
				? "en"
				: "es";
			const sessionId =
				typeof body.sessionId === "string" && body.sessionId.trim()
					? body.sessionId.trim().slice(0, 48)
					: crypto.randomUUID().slice(0, 12);

			const history: ChatTurn[] = Array.isArray(body.history)
				? body.history
						.filter(
							(t) =>
								t &&
								(t.role === "user" || t.role === "assistant") &&
								typeof t.content === "string",
						)
						.slice(-6)
						.map((t) => ({ role: t.role, content: t.content.slice(0, 500) }))
				: [];

			const incomingState: TripState = {
				...(body.tripState && typeof body.tripState === "object"
					? body.tripState
					: {}),
			};
			if (!incomingState.origin && typeof body.origin === "string" && body.origin.trim()) {
				incomingState.origin = body.origin.trim();
			}

			const extraction = await runPlannerExtraction({
				query,
				history,
				tripState: incomingState,
				lang,
				ai: env.AI,
			});

			let trips: TripOptionCard[] = [];
			let message = extraction.clarifyReply;
			let recommendedId: string | null = null;

			if (extraction.action === "quote" && extraction.resortIds.length > 0) {
				const byId = new Map(RESORTS_CATALOG.map((r) => [r.id, r]));
				const resorts = extraction.resortIds
					.map((id) => byId.get(id))
					.filter((r): r is (typeof RESORTS_CATALOG)[number] => Boolean(r))
					.slice(0, 3);

				const startDate = extraction.tripState.startDate || "2027-03-11";
				const endDate = extraction.tripState.endDate || "2027-03-15";
				const nights = daysBetween(startDate, endDate);
				const skiDays = Math.max(1, nights);
				const groupSize = extraction.tripState.groupSize || 5;

				const settled = await Promise.allSettled(
					resorts.map((resort) =>
						buildTripOptionCard({
							resort,
							origin: extraction.tripState.origin,
							startDate,
							endDate,
							nights,
							skiDays,
							groupSize,
							sessionId,
							lang,
							serpApiKey: env.SERPAPI_API_KEY,
							ctx,
						}),
					),
				);

				const rawTrips = settled
					.filter(
						(r): r is PromiseFulfilledResult<TripOptionCard> =>
							r.status === "fulfilled",
					)
					.map((r) => r.value);

				const ranked = await rankTripsAndBuildVerdict({
					trips: rawTrips,
					tripState: extraction.tripState,
					pollNote: extraction.pollNote,
					userQuery: query,
					lang,
					ai: env.AI,
				});
				trips = ranked.rankedTrips;
				recommendedId = ranked.recommendedId;
				message = ranked.verdict;
			}

			return Response.json(
				{
					action: extraction.action,
					message,
					recommendedId,
					tripState: extraction.tripState,
					trips,
					quickReplies: extraction.quickReplies,
					sessionId,
				},
				{
					headers: {
						...CORS_HEADERS,
						"Cache-Control": "no-store",
					},
				},
			);
		}

		if (pathname === "/api/trips" && request.method === "POST") {
			if (!env.ALPS2ALPS_TRIPS) {
				return Response.json(
					{ error: "Almacenamiento de dossiers no configurado" },
					{ status: 503, headers: CORS_HEADERS },
				);
			}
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
				return Response.json(
					{ error: "JSON inválido" },
					{ status: 400, headers: CORS_HEADERS },
				);
			}
			const trips = Array.isArray(body.trips) ? body.trips.slice(0, 3) : [];
			if (trips.length === 0) {
				return Response.json(
					{ error: "Faltan opciones de viaje" },
					{ status: 400, headers: CORS_HEADERS },
				);
			}

			const slugPrefix = (trips[0]?.resortId || "alps")
				.replace(/[^a-z0-9]/gi, "")
				.slice(0, 4)
				.toLowerCase();
			const id = `${slugPrefix}-${crypto.randomUUID().slice(0, 6)}`;
			const now = Date.now();
			const hours = Math.max(
				12,
				Math.min(168, Number(body.deadlineHours) || 48),
			);
			const dossier: StoredTripDossier = {
				id,
				mode: body.mode === "compare" && trips.length > 1 ? "compare" : "single",
				lang: body.lang?.toLowerCase().startsWith("en") ? "en" : "es",
				verdict:
					typeof body.verdict === "string" ? body.verdict.slice(0, 600) : "",
				trips,
				createdAt: new Date(now).toISOString(),
				lastQuotedAt: new Date(now).toISOString(),
				deadlineAt: new Date(now + hours * 3600 * 1000).toISOString(),
				votes: [],
			};

			await env.ALPS2ALPS_TRIPS.put(`trip:${id}`, JSON.stringify(dossier), {
				expirationTtl: 14 * 24 * 3600,
			});

			const shareUrl = `https://mfe-alps2alps-ask.alejandroramirez.workers.dev/trip/${id}`;
			return Response.json(
				{ id, url: shareUrl, dossier },
				{ headers: CORS_HEADERS },
			);
		}

		const tripApiMatch = pathname.match(/^\/api\/trips\/([a-z0-9-]+)(\/(vote|refresh))?$/i);
		if (tripApiMatch) {
			const id = tripApiMatch[1];
			const subAction = tripApiMatch[3];
			if (!env.ALPS2ALPS_TRIPS) {
				return Response.json(
					{ error: "KV no disponible" },
					{ status: 503, headers: CORS_HEADERS },
				);
			}
			const raw = await env.ALPS2ALPS_TRIPS.get(`trip:${id}`);
			if (!raw) {
				return Response.json(
					{ error: "Dossier no encontrado o caducado" },
					{ status: 404, headers: CORS_HEADERS },
				);
			}
			const dossier = JSON.parse(raw) as StoredTripDossier;

			if (!subAction && request.method === "GET") {
				return Response.json(dossier, { headers: CORS_HEADERS });
			}

			if (subAction === "vote" && request.method === "POST") {
				const body = (await request.json().catch(() => ({}))) as {
					name?: string;
					choice?: string;
				};
				const name = (body.name || "").trim().slice(0, 32);
				const choice = (body.choice || "").trim().slice(0, 32);
				if (!name || !choice) {
					return Response.json(
						{ error: "Indica tu nombre y tu voto" },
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
				const byId = new Map(RESORTS_CATALOG.map((r) => [r.id, r]));
				const refreshed = await Promise.all(
					dossier.trips.map(async (prev) => {
						const resort = byId.get(prev.resortId);
						if (!resort) return prev;
						const fresh = await buildTripOptionCard({
							resort,
							origin: prev.originLabel,
							startDate: prev.startDate,
							endDate: prev.endDate,
							nights: prev.nights,
							skiDays: prev.skiDays,
							groupSize: prev.groupSize,
							sessionId: `dossier-${id}`,
							lang: dossier.lang,
							serpApiKey: env.SERPAPI_API_KEY,
							ctx,
						});
						return {
							...fresh,
							recommended: prev.recommended,
							badgeLabel: prev.badgeLabel,
						};
					}),
				);
				dossier.trips = refreshed;
				dossier.lastQuotedAt = new Date().toISOString();
				await env.ALPS2ALPS_TRIPS.put(`trip:${id}`, JSON.stringify(dossier), {
					expirationTtl: 14 * 24 * 3600,
				});
				return Response.json(dossier, { headers: CORS_HEADERS });
			}
		}

		// Dynamic OpenGraph HTML for WhatsApp rich previews on /trip/:id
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
								? Math.round(first.transfer.totalPriceEur / Math.max(1, first.groupSize))
								: 0;
						const totalPp =
							transferPp +
							(first.rental.pricePerPersonEur ?? 0) +
							first.stayAndFlights.flightPerPersonEur +
							first.stayAndFlights.hotelTotalPerPersonEur;

						const ogTitle =
							dossier.mode === "compare"
								? `Votación Alpes (${first.startDate} → ${first.endDate}) · ${dossier.trips.map((t) => t.resortName).join(" vs ")}`
								: `Escapada a ${first.resortName} · ~${totalPp} €/persona (${first.groupSize} amigos)`;
						const ogDesc =
							dossier.mode === "compare"
								? `Compara precios reales de transfer Alps2Alps, alquiler y nieve en vivo, y vota tu estación favorita.`
								: `Transfer Alps2Alps, alquiler de esquís, nieve en vivo (${first.snow.snow7dCm ?? 0} cm) y confirmación del grupo.`;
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
		return withCors(assetRes);
	},
};
