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

		const assetUrl = new URL(request.url);
		assetUrl.pathname = pathname;
		const assetRes = await env.ASSETS.fetch(new Request(assetUrl, request));
		return withCors(assetRes);
	},
};
