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
} from "./apis";
import type { ProgressFn } from "./progress";
import {
	RESORTS_CATALOG,
	findCatalogResort,
	makeLiveResort,
	resortsForArrivalAirport,
	resolveArrivalAirport,
} from "./resorts";
import { apiError } from "./i18n";
import { attachHonestTradeoffs } from "./tradeoffs";
import {
	extractSkillLevel,
	gapFillQuestion,
	nextMissingVariable,
	rankTripOptions,
} from "./ranking";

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

async function resolveCandidateResorts(params: {
	arrivalAirportCode?: string;
	namedResorts: string[];
	resortIds: string[];
	priority: TripState["priority"];
	ctx?: ExecutionContext;
}) {
	const airport = await resolveArrivalAirportLive(
		params.arrivalAirportCode || "GVA",
		params.ctx,
	);
	const resolved: ReturnType<typeof makeLiveResort>[] = [];

	for (const name of params.namedResorts) {
		const live = await lookupLiveResort(name, airport, params.ctx);
		if (live && !resolved.some((r) => r.id === live.id)) resolved.push(live);
	}

	if (resolved.length === 0) {
		const byId = new Map(RESORTS_CATALOG.map((r) => [r.id, r]));
		for (const id of params.resortIds) {
			const catalog = byId.get(id);
			if (catalog) {
				resolved.push(
					makeLiveResort({
						name: catalog.name,
						country: catalog.country.en,
						lat: catalog.lat,
						lon: catalog.lon,
						airport,
					}),
				);
			}
		}
	}

	if (resolved.length < 3) {
		const fromAirport = resortsForArrivalAirport(
			airport,
			params.priority ?? "balanced",
		);
		for (const resort of fromAirport) {
			if (resolved.length >= 4) break;
			if (!resolved.some((r) => r.id === resort.id)) resolved.push(resort);
		}
	}

	if (resolved.length < 3) {
		for (const hint of ["Chamonix", "Morzine", "Verbier", "Megeve", "Flaine"]) {
			if (resolved.length >= 4) break;
			const live = await lookupLiveResort(hint, airport, params.ctx);
			if (live && !resolved.some((r) => r.id === live.id)) resolved.push(live);
		}
	}

	return { airport, resorts: resolved.slice(0, 4) };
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
	const { query, lang, sessionId, history, env, ctx, originBase, onProgress } =
		params;

	const extraction = await runPlannerExtraction({
		query,
		history,
		tripState: params.tripState,
		lang,
		ai: env.AI,
	});
	const skillFromQuery = extractSkillLevel(query);
	if (skillFromQuery) extraction.tripState.skillLevel = skillFromQuery;
	else if (params.tripState.skillLevel) {
		extraction.tripState.skillLevel = params.tripState.skillLevel;
	}

	if (extraction.action !== "quote") {
		extraction.action = "quote";
		extraction.tripState.arrivalAirport =
			extraction.tripState.arrivalAirport || params.tripState.arrivalAirport || "GVA";
		extraction.tripState.groupSize =
			extraction.tripState.groupSize || params.tripState.groupSize || 4;
	}

	const missingBeforeDefaults = nextMissingVariable({
		...params.tripState,
		...extraction.tripState,
	});

	const startDate = extraction.tripState.startDate || "2027-03-13";
	const endDate = extraction.tripState.endDate || "2027-03-17";
	const nights = daysBetween(startDate, endDate);
	const skiDays = Math.max(1, nights);
	const groupSize = extraction.tripState.groupSize || 4;
	extraction.tripState.startDate = startDate;
	extraction.tripState.endDate = endDate;
	extraction.tripState.groupSize = groupSize;
	extraction.tripState.nights = nights;

	const { airport, resorts } = await resolveCandidateResorts({
		arrivalAirportCode: extraction.tripState.arrivalAirport,
		namedResorts: extraction.namedResorts,
		resortIds: extraction.resortIds,
		priority: extraction.tripState.priority,
		ctx,
	});
	extraction.tripState.arrivalAirport = airport.iata || extraction.tripState.arrivalAirport;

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
				message:
					lang === "en"
						? "Tell me which resort to compare across days."
						: "Dime qué estación comparar entre días.",
				recommendedId: null,
				tripState: extraction.tripState,
				trips: [],
				dayComparison: null,
				share: null,
				quickReplies: extraction.quickReplies,
				sessionId,
			};
		}
		const liveResort =
			(await lookupLiveResort(resort.name, airport, ctx)) ||
			makeLiveResort({
				name: resort.name,
				airport,
				lat: resort.lat,
				lon: resort.lon,
			});
		const comparison = await compareTransferDays({
			resort: liveResort,
			arrivalAirport: airport,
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
			origin: extraction.tripState.origin,
			arrivalAirport: airport,
			startDate: extraction.tripState.startDate || startDate,
			endDate: extraction.tripState.endDate || endDate,
			nights,
			skiDays,
			groupSize,
			sessionId,
			lang,
			serpApiKey: env.SERPAPI_API_KEY,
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
			message: buildDayComparisonVerdict(comparison, lang),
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
		resorts.map((resort) =>
			buildTripOptionCard({
				resort,
				origin: extraction.tripState.origin,
				arrivalAirport: airport,
				startDate,
				endDate,
				nights,
				skiDays,
				groupSize,
				sessionId,
				lang,
				serpApiKey: env.SERPAPI_API_KEY,
				firecrawlApiKey: env.FIRECRAWL_API_KEY,
				kv: env.ALPS2ALPS_TRIPS,
				ctx,
				ai: env.AI,
				onProgress,
				skillLevel: extraction.tripState.skillLevel,
			}),
		),
	);
	const rawTrips = settled
		.filter(
			(r): r is PromiseFulfilledResult<TripOptionCard> => r.status === "fulfilled",
		)
		.map((r) => r.value);

	const ranked = await rankTripsAndBuildVerdict({
		trips: rawTrips,
		tripState: {
			...extraction.tripState,
			namedResorts: extraction.namedResorts,
		},
		pollNote: extraction.pollNote,
		userQuery: query,
		lang,
		ai: env.AI,
	});
	ranked.rankedTrips = rankTripOptions(ranked.rankedTrips, {
		skillLevel: extraction.tripState.skillLevel,
		priority: extraction.tripState.priority,
		previousOrder: params.tripState.lastResortIds,
		lang,
	});
	ranked.recommendedId = ranked.rankedTrips[0]?.resortId ?? ranked.recommendedId;
	const top = ranked.rankedTrips[0];
	const runner = ranked.rankedTrips[1];
	if (top) {
		ranked.verdict =
			lang === "en"
				? `I'd start with **${top.resortName}**${runner ? ` and keep ${runner.resortName} as the backup` : ""}. ${top.rankReason || ""}`.trim()
				: `Yo empezaría por **${top.resortName}**${runner ? ` y dejaría ${runner.resortName} como plan B` : ""}. ${top.rankReason || ""}`.trim();
	}
	if (missingBeforeDefaults) {
		const ask = gapFillQuestion(missingBeforeDefaults, lang);
		if (ask && !ranked.verdict.includes(ask)) {
			ranked.verdict = `${ranked.verdict} ${ask}`.trim();
		}
	}

	let share: ChatSharePayload | null = null;
	let message = ranked.verdict;
	if (extraction.intent === "group_share") {
		if (!env.ALPS2ALPS_TRIPS) {
			message =
				lang === "en"
					? `${ranked.verdict} Open a resort card to book the transfer or ski rental on Alps2Alps.`
					: `${ranked.verdict} Abre una tarjeta de estación para reservar el transfer o el alquiler en Alps2Alps.`;
		} else {
			try {
				const shareTrips = ranked.rankedTrips.filter((t) => !t.unavailable);
				const created = await createTripDossier({
					kv: env.ALPS2ALPS_TRIPS,
					originBase,
					mode: shareTrips.length > 1 ? "compare" : "single",
					lang,
					verdict: ranked.verdict,
					trips: (shareTrips.length > 0 ? shareTrips : ranked.rankedTrips).slice(0, 3),
				});
				const quoteUrl =
					ranked.rankedTrips.find((t) => t.recommended)?.transfer.quoteUrl ||
					ranked.rankedTrips[0]?.transfer.quoteUrl ||
					null;
				share = {
					dossierId: created.id,
					dossierUrl: created.url,
					quoteUrl,
					whatsappUrl: "",
				};
				message =
					lang === "en"
						? `${ranked.verdict}${quoteUrl ? ` Direct Alps2Alps quote: ${quoteUrl}` : " Open a resort card to book on Alps2Alps."}`
						: `${ranked.verdict}${quoteUrl ? ` Cotización directa Alps2Alps: ${quoteUrl}` : " Abre una tarjeta de estación para reservar en Alps2Alps."}`;
			} catch {
				message =
					lang === "en"
						? `${ranked.verdict} Open a resort card to book on Alps2Alps.`
						: `${ranked.verdict} Abre una tarjeta de estación para reservar en Alps2Alps.`;
			}
		}
	}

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
				? "4 friends from Geneva, 4 days"
				: "4 amigos desde Ginebra, 4 días",
		lang: params.lang,
		sessionId: "default-plan",
		history: [],
		tripState: {
			arrivalAirport: "GVA",
			groupSize: 4,
			nights: 4,
			priority: "balanced",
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
