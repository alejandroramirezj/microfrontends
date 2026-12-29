import {
	type ChatTurn,
	type PlannerIntent,
	type TripState,
	buildDayComparisonVerdict,
	rankTripsAndBuildVerdict,
	runPlannerExtraction,
} from "./ai";
import {
	type DayComparison,
	type TripOptionCard,
	buildTripOptionCard,
	compareTransferDays,
	lookupLiveResort,
	resolveArrivalAirportLive,
	searchBookingLocations,
} from "./apis";
import type { ProgressFn } from "./progress";
import {
	RESORTS_CATALOG,
	findCatalogResort,
	makeLiveResort,
	pickFallbackResorts,
	resolveArrivalAirport,
} from "./resorts";
import {
	airportForResort,
	extractCountryPreferences,
	extractNamedResortsFromCatalog,
	liveResortFromCatalogHit,
	loadLiveResortCatalog,
	matchLiveCatalogResort,
} from "./catalog.ts";
import { apiError } from "./i18n";
import { attachHonestTradeoffs } from "./tradeoffs";
import { extractSkillLevel, rankTripOptions } from "./ranking";
import { extractGroupSizeFromQuery } from "./groupSize";

export interface ChatSharePayload {
	dossierId: string;
	dossierUrl: string;
	quoteUrl: string | null;
	whatsappUrl: string;
}

export interface ChatResult {
	action: "clarify" | "quote";
	intent: PlannerIntent;
	message: string;
	recommendedId: string | null;
	tripState: TripState;
	trips: TripOptionCard[];
	dayComparison: DayComparison | null;
	share: ChatSharePayload | null;
	quickReplies: string[];
	sessionId: string;
}

export interface ChatEnv {
	AI?: Ai;
	SERPAPI_API_KEY?: string;
	FIRECRAWL_API_KEY?: string;
	ALPS2ALPS_TRIPS?: KVNamespace;
}

function daysBetween(startIso: string, endIso: string): number {
	const a = Date.parse(`${startIso}T12:00:00Z`);
	const b = Date.parse(`${endIso}T12:00:00Z`);
	if (Number.isNaN(a) || Number.isNaN(b) || b <= a) return 4;
	return Math.max(1, Math.min(14, Math.round((b - a) / 86400000)));
}

function stripChatUrls(text: string): string {
	return text
		.replace(/https?:\/\/\S+/gi, "")
		.replace(/\b(?:booking|ski-rental)\.alps2alps\.com\S*/gi, "")
		.replace(/\s{2,}/g, " ")
		.replace(/\s+([.,!?])/g, "$1")
		.trim();
}

async function resolveCandidateResorts(params: {
	arrivalAirportCode?: string;
	namedResorts: string[];
	resortIds: string[];
	priority: TripState["priority"];
	skillLevel?: TripState["skillLevel"];
	countries?: string[];
	query: string;
	ctx?: ExecutionContext;
	kv?: KVNamespace;
}) {
	const liveCatalog = await loadLiveResortCatalog({
		kv: params.kv,
		ctx: params.ctx,
	});
	const namedFromCatalog = extractNamedResortsFromCatalog(
		params.query,
		liveCatalog,
	);
	const bookingNamed: string[] = [];
	const skip = new Set([
		"austria",
		"switzerland",
		"france",
		"italy",
		"march",
		"february",
		"january",
		"april",
		"december",
		"couple",
		"family",
		"friends",
		"monday",
		"saturday",
	]);
	const leftover = Array.from(
		params.query.matchAll(/\b[A-Z][A-Za-z'’-]{3,}\b/g),
	)
		.map((match) => match[0])
		.filter((token) => !skip.has(token.toLowerCase()))
		.slice(0, 4);
	for (const token of leftover) {
		if (
			namedFromCatalog.some((name) =>
				name.toLowerCase().includes(token.toLowerCase()),
			)
		) {
			continue;
		}
		const hits = await searchBookingLocations(
			token,
			params.ctx,
			"resort",
			params.kv,
		);
		const resortHit = hits.find((item) => item.type === "resort");
		if (
			resortHit &&
			resortHit.name.toLowerCase().includes(token.toLowerCase())
		) {
			bookingNamed.push(resortHit.name);
		}
	}
	const namedResorts = Array.from(
		new Set([...params.namedResorts, ...namedFromCatalog, ...bookingNamed]),
	);
	const userAirport = params.arrivalAirportCode
		? await resolveArrivalAirportLive(params.arrivalAirportCode, params.ctx)
		: null;
	const resolved: ReturnType<typeof makeLiveResort>[] = [];

	for (const name of namedResorts) {
		const liveHit = matchLiveCatalogResort(name, liveCatalog);
		const curated = findCatalogResort(name);
		const airport =
			userAirport ||
			(curated
				? airportForResort(curated)
				: liveHit
					? airportForResort({
							airportCode: "",
							lat: liveHit.latitude ?? 45.9,
							lon: liveHit.longitude ?? 6.87,
							country: {
								es: liveHit.country || "Alpes",
								en: liveHit.country || "Alps",
							},
						})
					: resolveArrivalAirport("GVA")!);
		const live = liveHit
			? liveResortFromCatalogHit({ hit: liveHit, airport })
			: await lookupLiveResort(
					name,
					userAirport || ({ iata: "", name: "", bookingQuery: "", aliases: [] } as typeof airport),
					params.ctx,
					params.kv,
					liveCatalog,
				);
		if (live && !resolved.some((r) => r.id === live.id)) resolved.push(live);
	}

	if (resolved.length < 3 && params.resortIds.length > 0) {
		const countries = params.countries ?? [];
		for (const id of params.resortIds) {
			if (resolved.length >= 3) break;
			const catalogResort = RESORTS_CATALOG.find((r) => r.id === id);
			if (!catalogResort) continue;
			if (
				countries.length > 0 &&
				!countries.some(
					(country) =>
						catalogResort.country.en.toLowerCase() === country.toLowerCase() ||
						catalogResort.country.es.toLowerCase() === country.toLowerCase(),
				)
			) {
				continue;
			}
			if (resolved.some((r) => r.id === catalogResort.id)) continue;
			const airport = userAirport || airportForResort(catalogResort);
			resolved.push(
				makeLiveResort({
					name: catalogResort.name,
					country: catalogResort.country.en,
					lat: catalogResort.lat,
					lon: catalogResort.lon,
					airport,
				}),
			);
		}
	}

	if (resolved.length < 3) {
		const countries = params.countries ?? [];
		const pool = RESORTS_CATALOG.filter((resort) => {
			if (countries.length === 0) return true;
			return countries.some(
				(country) =>
					resort.country.en.toLowerCase() === country.toLowerCase() ||
					resort.country.es.toLowerCase() === country.toLowerCase(),
			);
		});
		const ranked = pickFallbackResorts(
			params.priority ?? "balanced",
			resolved.map((r) => r.id),
			pool.length >= 3 ? pool : RESORTS_CATALOG,
			params.skillLevel,
		);
		const mixed: typeof ranked = [];
		if (countries.length > 1) {
			for (const country of countries) {
				const hit = ranked.find(
					(resort) =>
						resort.country.en.toLowerCase() === country.toLowerCase() &&
						!mixed.some((item) => item.id === resort.id),
				);
				if (hit) mixed.push(hit);
			}
		}
		for (const resort of [...mixed, ...ranked]) {
			if (resolved.length >= 3) break;
			if (resolved.some((r) => r.id === resort.id)) continue;
			const airport = userAirport || airportForResort(resort);
			resolved.push(
				makeLiveResort({
					name: resort.name,
					country: resort.country.en,
					lat: resort.lat,
					lon: resort.lon,
					airport,
				}),
			);
		}
	}

	const fallbackAirport =
		userAirport ||
		(resolved[0]
			? airportForResort(resolved[0])
			: resolveArrivalAirport("GVA")!);
	return { airport: fallbackAirport, resorts: resolved.slice(0, 3), namedResorts };
}

export async function createTripDossier(params: {
	kv: KVNamespace;
	originBase: string;
	mode: "single" | "compare";
	lang: "es" | "en";
	verdict: string;
	trips: TripOptionCard[];
	deadlineHours?: number;
}): Promise<{ id: string; url: string }> {
	const trips = params.trips.slice(0, 3);
	if (trips.length === 0) {
		throw new Error("missing trips");
	}
	const slugPrefix = (trips[0]?.resortId || "alps")
		.replace(/[^a-z0-9]/gi, "")
		.slice(0, 4)
		.toLowerCase();
	const id = `${slugPrefix}-${crypto.randomUUID().slice(0, 6)}`;
	const now = Date.now();
	const hours = Math.max(12, Math.min(168, Number(params.deadlineHours) || 48));
	const dossier = {
		id,
		mode: params.mode === "compare" && trips.length > 1 ? "compare" : "single",
		lang: params.lang,
		verdict: params.verdict.slice(0, 600),
		trips,
		createdAt: new Date(now).toISOString(),
		lastQuotedAt: new Date(now).toISOString(),
		deadlineAt: new Date(now + hours * 3600 * 1000).toISOString(),
		votes: [],
	};
	await params.kv.put(`trip:${id}`, JSON.stringify(dossier), {
		expirationTtl: 14 * 24 * 3600,
	});
	return { id, url: `${params.originBase.replace(/\/+$/, "")}/trip/${id}` };
}

export async function runChatPlanner(params: {
	query: string;
	lang: "es" | "en";
	sessionId: string;
	history: ChatTurn[];
	tripState: TripState;
	env: ChatEnv;
	ctx: ExecutionContext;
	originBase: string;
	onProgress?: ProgressFn;
}): Promise<ChatResult> {
	const { query, lang, sessionId, history, env, ctx, onProgress } = params;

	const extraction = await runPlannerExtraction({
		query,
		history,
		tripState: params.tripState,
		lang,
		ai: env.AI,
	});
	const groupFromQuery = extractGroupSizeFromQuery(query);
	if (groupFromQuery) extraction.tripState.groupSize = groupFromQuery;
	const skillFromQuery = extractSkillLevel(query);
	if (skillFromQuery) extraction.tripState.skillLevel = skillFromQuery;
	else if (query.trim().split(/\s+/).length <= 6 && params.tripState.skillLevel) {
		extraction.tripState.skillLevel = params.tripState.skillLevel;
	} else {
		extraction.tripState.skillLevel = undefined;
	}

	if (extraction.action === "clarify") {
		return {
			action: "clarify",
			intent: extraction.intent,
			message: stripChatUrls(
				extraction.clarifyReply ||
					(lang === "en"
						? "Tell me who is travelling, rough dates, and what matters most (short transfer, après-ski, easy slopes, or high-altitude snow)."
						: "Dime cuántos sois, fechas aproximadas y qué priorizáis (transfer corto, après-ski, pistas fáciles o nieve de alta cota)."),
			),
			recommendedId: null,
			tripState: extraction.tripState,
			trips: [],
			dayComparison: null,
			share: null,
			quickReplies: extraction.quickReplies,
			sessionId,
		};
	}

	const startDate = extraction.tripState.startDate || "2027-03-13";
	const endDate = extraction.tripState.endDate || "2027-03-17";
	const nights = daysBetween(startDate, endDate);
	const skiDays = Math.max(1, nights);
	const groupSize = extraction.tripState.groupSize || 4;
	extraction.tripState.startDate = startDate;
	extraction.tripState.endDate = endDate;
	extraction.tripState.groupSize = groupSize;
	extraction.tripState.nights = nights;

	const countries = extractCountryPreferences(query);
	const { airport, resorts, namedResorts } = await resolveCandidateResorts({
		arrivalAirportCode: extraction.tripState.arrivalAirport,
		namedResorts: extraction.namedResorts,
		resortIds: extraction.resortIds,
		priority: extraction.tripState.priority,
		skillLevel: extraction.tripState.skillLevel,
		countries,
		query,
		ctx,
		kv: env.ALPS2ALPS_TRIPS,
	});
	extraction.namedResorts = namedResorts;
	extraction.tripState.namedResorts = namedResorts;
	if (extraction.tripState.arrivalAirport) {
		extraction.tripState.arrivalAirport =
			airport.iata || extraction.tripState.arrivalAirport;
	}

	if (extraction.intent === "compare_days") {
		const named = extraction.namedResorts[0];
		const shortest = resorts
			.slice()
			.sort((a, b) => a.approxTransferMin - b.approxTransferMin)[0];
		const resort =
			(named
				? resorts.find((r) =>
						r.name.toLowerCase().includes(named.toLowerCase()),
					)
				: null) ||
			shortest ||
			resorts[0] ||
			findCatalogResort("Chamonix");
		if (!resort) {
			return {
				action: "quote",
				intent: "compare_days",
				message: stripChatUrls(
					lang === "en"
						? "Tell me which resort to compare across days."
						: "Dime qué estación comparar entre días.",
				),
				recommendedId: null,
				tripState: extraction.tripState,
				trips: [],
				dayComparison: null,
				share: null,
				quickReplies: extraction.quickReplies,
				sessionId,
			};
		}
		const resortAirport =
			(extraction.tripState.arrivalAirport
				? airport
				: resolveArrivalAirport(resort.airportCode)) || airport;
		const liveResort =
			(await lookupLiveResort(
				resort.name,
				resortAirport,
				ctx,
				env.ALPS2ALPS_TRIPS,
			)) ||
			makeLiveResort({
				name: resort.name,
				airport: resortAirport,
				lat: resort.lat,
				lon: resort.lon,
			});
		const comparison = await compareTransferDays({
			resort: liveResort,
			arrivalAirport: resortAirport,
			startDates:
				extraction.compareDates.length > 0
					? extraction.compareDates
					: [startDate],
			nights,
			groupSize,
			sessionId,
			lang,
			ctx,
			onProgress,
		});
		const cheapest = comparison.days.find(
			(d) => d.startDate === comparison.cheapestStartDate,
		);
		if (cheapest) {
			extraction.tripState.startDate = cheapest.startDate;
			extraction.tripState.endDate = cheapest.endDate;
		}
		const card = await buildTripOptionCard({
			resort: liveResort,
			origin: undefined,
			arrivalAirport: resortAirport,
			startDate: extraction.tripState.startDate || startDate,
			endDate: extraction.tripState.endDate || endDate,
			nights,
			skiDays,
			groupSize,
			sessionId,
			lang,
			firecrawlApiKey: env.FIRECRAWL_API_KEY,
			kv: env.ALPS2ALPS_TRIPS,
			ctx,
			ai: env.AI,
			onProgress,
			skillLevel: extraction.tripState.skillLevel,
		});
		const dayCards = attachHonestTradeoffs([card], lang);
		return {
			action: "quote",
			intent: "compare_days",
			message: stripChatUrls(buildDayComparisonVerdict(comparison, lang)),
			recommendedId: card.transfer.live ? card.resortId : null,
			tripState: extraction.tripState,
			trips: dayCards,
			dayComparison: comparison,
			share: null,
			quickReplies: extraction.quickReplies,
			sessionId,
		};
	}

	const settled = await Promise.allSettled(
		resorts.map((resort) => {
			const resortAirport =
				(extraction.tripState.arrivalAirport
					? airport
					: resolveArrivalAirport(resort.airportCode)) || airport;
			return buildTripOptionCard({
				resort,
				arrivalAirport: resortAirport,
				startDate,
				endDate,
				nights,
				skiDays,
				groupSize,
				sessionId,
				lang,
				firecrawlApiKey: env.FIRECRAWL_API_KEY,
				kv: env.ALPS2ALPS_TRIPS,
				ctx,
				ai: env.AI,
				onProgress,
				skillLevel: extraction.tripState.skillLevel,
			});
		}),
	);
	const rawTrips = settled
		.filter(
			(r): r is PromiseFulfilledResult<TripOptionCard> => r.status === "fulfilled",
		)
		.map((r) => r.value);

	const preRankedTrips = rankTripOptions(rawTrips, {
		skillLevel: extraction.tripState.skillLevel,
		priority: extraction.tripState.priority,
		previousOrder: params.tripState.lastResortIds,
		namedResorts: extraction.namedResorts,
		lang,
	});

	const ranked = await rankTripsAndBuildVerdict({
		trips: preRankedTrips,
		tripState: {
			...extraction.tripState,
			namedResorts: extraction.namedResorts,
		},
		pollNote: extraction.pollNote,
		userQuery: query,
		lang,
		ai: env.AI,
	});
	ranked.recommendedId = ranked.rankedTrips[0]?.resortId ?? ranked.recommendedId;
	const message = stripChatUrls(ranked.verdict);

	return {
		action: "quote",
		intent: extraction.intent,
		message,
		recommendedId: ranked.recommendedId,
		tripState: {
			...extraction.tripState,
			lastResortIds: ranked.rankedTrips.map((t) => t.resortId),
		},
		trips: ranked.rankedTrips,
		dayComparison: null,
		share: null,
		quickReplies: extraction.quickReplies,
		sessionId,
	};
}

export async function runDefaultPlan(params: {
	lang: "es" | "en";
	env: ChatEnv;
	ctx: ExecutionContext;
	onProgress?: ProgressFn;
}): Promise<ChatResult> {
	return runChatPlanner({
		query:
			params.lang === "en"
				? "Family of 4 in March, easy slopes, short transfer"
				: "Familia de 4 en marzo, pistas fáciles, transfer corto",
		lang: params.lang,
		sessionId: "default-plan",
		history: [],
		tripState: {
			groupSize: 4,
			nights: 4,
			priority: "short-transfer",
		},
		env: params.env,
		ctx: params.ctx,
		originBase: "",
		onProgress: params.onProgress,
	});
}

export function parseChatBody(body: {
	query?: string;
	lang?: string;
	origin?: string;
	arrivalAirport?: string;
	sessionId?: string;
	history?: ChatTurn[];
	tripState?: TripState;
	intent?: PlannerIntent;
}): {
	query: string;
	lang: "es" | "en";
	sessionId: string;
	history: ChatTurn[];
	tripState: TripState;
} | { error: string } {
	const query =
		typeof body.query === "string" ? body.query.trim().slice(0, 600) : "";
	const lang: "es" | "en" = body.lang?.toLowerCase().startsWith("en")
		? "en"
		: "es";
	if (!query) return { error: apiError(lang, "emptyQuery") };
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
	if (
		!incomingState.origin &&
		typeof body.origin === "string" &&
		body.origin.trim()
	) {
		incomingState.origin = body.origin.trim();
	}
	if (
		typeof body.arrivalAirport === "string" &&
		body.arrivalAirport.trim()
	) {
		incomingState.arrivalAirport = body.arrivalAirport.trim();
	}
	if (body.intent) incomingState.intent = body.intent;
	if (incomingState.arrivalAirport) {
		const resolved = resolveArrivalAirport(incomingState.arrivalAirport);
		if (resolved?.iata) incomingState.arrivalAirport = resolved.iata;
	}
	return { query, lang, sessionId, history, tripState: incomingState };
}
