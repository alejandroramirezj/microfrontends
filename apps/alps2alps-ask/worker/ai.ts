import type { DayComparison, TripOptionCard } from "./apis";
import { formatEur } from "./progress";
import {
	RESORTS_CATALOG,
	type TripPriority,
	extractArrivalAirportFromQuery,
	extractDepartureCityFromQuery,
	extractNamedResortsFromQuery,
	pickFallbackResorts,
	resolveArrivalAirport,
} from "./resorts";
import { looksSpanish } from "./i18n";
import {
	attachHonestTradeoffs,
	eventsDigest,
	wantsVibeOrEvents,
} from "./tradeoffs";
import {
	extractExplicitTripDates,
	queryHasExplicitDatesOrDuration,
} from "./tripDates";
import { extractGroupSizeFromQuery } from "./groupSize";

export type PlannerIntent =
	| "compare_resorts"
	| "compare_days"
	| "group_share";

export interface ChatTurn {
	role: "user" | "assistant";
	content: string;
}

export interface TripState {
	origin?: string;
	arrivalAirport?: string;
	startDate?: string; // YYYY-MM-DD
	endDate?: string; // YYYY-MM-DD
	nights?: number;
	groupSize?: number;
	priority?: TripPriority;
	skillLevel?: "beginner" | "intermediate" | "advanced" | "mixed";
	intent?: PlannerIntent;
	namedResorts?: string[];
	lastResortIds?: string[];
}

export interface PlannerExtraction {
	action: "clarify" | "quote";
	intent: PlannerIntent;
	clarifyReply: string;
	pollNote?: string;
	tripState: TripState;
	resortIds: string[];
	namedResorts: string[];
	compareDates: string[];
	quickReplies: string[];
}

const AI_MODEL = "@cf/meta/llama-3.3-70b-instruct-fp8-fast";

const RESORT_SUMMARY_LINE = RESORTS_CATALOG.map(
	(r) =>
		`${r.id} (${r.name}, ${r.country.en}, airport:${r.airportCode}, transfer:${r.approxTransferMin}m, apres:${r.apresSki}/3, budgetTier:${r.budgetTier}/3, elev:${r.elevationM}m)`,
).join("\n");

function addDays(isoDate: string, days: number): string {
	const d = new Date(`${isoDate}T12:00:00Z`);
	d.setUTCDate(d.getUTCDate() + days);
	return d.toISOString().slice(0, 10);
}

function weekdayUtc(isoDate: string): number {
	return new Date(`${isoDate}T12:00:00Z`).getUTCDay();
}

function nextWeekdayOnOrAfter(isoDate: string, weekday: number): string {
	const current = weekdayUtc(isoDate);
	const diff = (weekday - current + 7) % 7;
	return addDays(isoDate, diff);
}

function nextUpcomingSkiDates(monthHint?: number, nights = 4): {
	startDate: string;
	endDate: string;
} {
	const now = new Date();
	let year = now.getUTCFullYear();
	let month = monthHint ?? now.getUTCMonth() + 2;
	if (month > 12) {
		month -= 12;
		year += 1;
	} else if (month < now.getUTCMonth() + 1) {
		year += 1;
	}
	const probe = new Date(Date.UTC(year, month - 1, 12, 12, 0, 0));
	const startDate = nextWeekdayOnOrAfter(probe.toISOString().slice(0, 10), 6);
	const endDate = addDays(startDate, Math.max(2, Math.min(10, nights)));
	return { startDate, endDate };
}

export function detectIntent(query: string, prev?: TripState): PlannerIntent {
	const norm = query
		.toLowerCase()
		.normalize("NFD")
		.replace(/[\u0300-\u036f]/g, "");
	if (
		/\b(whatsapp|enlace|link|votar|votacion|dossier|decidir en grupo|group decision|shareable|compart)\b/.test(
			norm,
		)
	) {
		return "group_share";
	}
	if (
		/\b(que dia|which day|cheapest day|sabado|saturday|lunes|monday|entre semana|weekday|mas barato el|sale mejor)\b/.test(
			norm,
		)
	) {
		return "compare_days";
	}
	if (
		/\b(donde esquiar|where to ski|no se donde|not sure where|comparar estaciones|compare resorts)\b/.test(
			norm,
		)
	) {
		return "compare_resorts";
	}
	return prev?.intent ?? "compare_resorts";
}

function saturdayMondayAround(startDate: string, nights: number): string[] {
	const saturday = nextWeekdayOnOrAfter(startDate, 6);
	const monday = addDays(saturday, 2);
	const extra = [addDays(saturday, 1), addDays(saturday, 3)];
	return Array.from(new Set([saturday, monday, ...extra])).slice(0, 4);
}

function deterministicFallbackParse(
	query: string,
	prev: TripState,
	lang: "es" | "en",
): PlannerExtraction {
	const norm = query
		.toLowerCase()
		.normalize("NFD")
		.replace(/[\u0300-\u036f]/g, "");

	const nextState: TripState = { ...prev };
	const intent = detectIntent(query, prev);
	nextState.intent = intent;

	const airportFromQuery = extractArrivalAirportFromQuery(query);
	if (airportFromQuery?.iata) {
		nextState.arrivalAirport = airportFromQuery.iata;
	} else if (prev.arrivalAirport) {
		nextState.arrivalAirport = prev.arrivalAirport;
	}

	const departure = extractDepartureCityFromQuery(query);
	if (departure) nextState.origin = departure;
	else if (prev.origin) nextState.origin = prev.origin;

	const namedResorts = extractNamedResortsFromQuery(query);
	if (namedResorts.length > 0) nextState.namedResorts = namedResorts;

	const parsedGroupSize = extractGroupSizeFromQuery(query);
	if (parsedGroupSize) nextState.groupSize = parsedGroupSize;

	const daysMatch = norm.match(/\b(\d{1,2})\s*(?:dias|noches|days|nights)\b/);
	if (daysMatch) {
		const d = Number.parseInt(daysMatch[1], 10);
		if (d >= 2 && d <= 10) nextState.nights = d;
	}

	const months: Record<string, number> = {
		enero: 1,
		january: 1,
		febrero: 2,
		february: 2,
		marzo: 3,
		march: 3,
		abril: 4,
		april: 4,
		diciembre: 12,
		december: 12,
	};
	let monthHint: number | undefined;
	for (const [mName, mNum] of Object.entries(months)) {
		if (norm.includes(mName)) {
			monthHint = mNum;
			break;
		}
	}

	const isoMatches = query.match(/\b202\d-\d{2}-\d{2}\b/g);
	const explicitDates = extractExplicitTripDates(
		query,
		new Date().toISOString().slice(0, 10),
	);
	if (explicitDates) {
		nextState.startDate = explicitDates.startDate;
		nextState.endDate = explicitDates.endDate;
		nextState.nights = explicitDates.nights;
	} else if (isoMatches && isoMatches.length >= 2) {
		nextState.startDate = isoMatches[0];
		nextState.endDate = isoMatches[1];
	} else if (isoMatches && isoMatches.length === 1) {
		nextState.startDate = isoMatches[0];
		nextState.endDate = addDays(isoMatches[0], nextState.nights ?? 4);
	} else if (monthHint || (!nextState.startDate && (nextState.arrivalAirport || nextState.groupSize || nextState.origin))) {
		const dates = nextUpcomingSkiDates(monthHint, nextState.nights ?? 4);
		nextState.startDate = dates.startDate;
		nextState.endDate = dates.endDate;
	}

	if (/\b(barato|economico|presupuesto bajo|budget|cheaper|cheap)\b/.test(norm)) {
		nextState.priority = "budget";
	} else if (/\b(poco coche|menos transfer|cerca|transfer corto|short transfer|shorter transfer|close)\b/.test(norm)) {
		nextState.priority = "short-transfer";
	} else if (/\b(fiesta|apres|apres-ski|apresski|marcha|party|nightlife|ambiente)\b/.test(norm)) {
		nextState.priority = "apres-ski";
	} else if (/\b(nieve|polvo|powder|glaciar|alta cota|high-altitude|high altitude|snow)\b/.test(norm)) {
		nextState.priority = "powder";
	} else if (
		/\b(familia|family|amigos|friends|pareja|couple|austria|suiza|switzerland|francia|france|italia|italy)\b/.test(
			norm,
		) ||
		!nextState.priority
	) {
		nextState.priority = "balanced";
	}

	const isHelpChoose =
		/^(hola|hello|hi|hey|buenas|help|ayuda)\b[!.? ]*$/i.test(norm) ||
		/\b(ayudame a elegir|help me choose|no se donde ir|not sure where to go|que me recomiendas|what do you recommend)\b/.test(
			norm,
		);
	if (isHelpChoose && namedResorts.length === 0 && !nextState.arrivalAirport && query.length < 65) {
		return {
			action: "clarify",
			intent: "compare_resorts",
			clarifyReply:
				lang === "en"
					? "Happy to narrow it down. What matters most for this trip — easy slopes with a short transfer, lively après-ski, high-altitude snow, or keeping the budget tight?"
					: "Encantado de ayudarte a elegir. ¿Qué pesa más en este viaje: pistas fáciles y transfer corto, buen après-ski, nieve de alta cota o ajustar el presupuesto?",
			tripState: { ...nextState, priority: "balanced" },
			resortIds: [],
			namedResorts: [],
			compareDates: [],
			quickReplies:
				lang === "en"
					? [
							"Family of 4 in March, easy slopes, short transfer",
							"5 friends Feb 6–9, fun après-ski, 2 beginners",
							"Couple looking for high-altitude snow in France or Switzerland",
							"Budget-friendly ski trip for 4 in January",
						]
					: [
							"Familia de 4 en marzo, pistas fáciles, transfer corto",
							"5 amigos 6–9 feb, après-ski top, 2 principiantes",
							"Pareja buscando nieve de alta cota en Francia o Suiza",
							"Escapada económica para 4 en enero",
						],
		};
	}

	if (
		/\b(te pego|pego las fechas|paste our whatsapp|paste.*poll)\b/.test(norm) &&
		query.length < 75 &&
		!isoMatches
	) {
		return {
			action: "clarify",
			intent,
			clarifyReply:
				lang === "en"
					? "Paste the dates your group is considering. I'll pull live Alps2Alps quotes for those days."
					: "Pega aquí las fechas que estáis mirando. Os cotizo opciones reales en Alps2Alps al momento.",
			tripState: nextState,
			resortIds: [],
			namedResorts,
			compareDates: [],
			quickReplies:
				lang === "en"
					? [
							"Not sure where to ski from Geneva",
							"Which day is cheapest: Saturday vs Monday?",
							"Plan a ski trip for 5 friends from Geneva",
						]
					: [
							"No sé dónde esquiar desde Ginebra",
							"¿Qué día me sale mejor: sábado o lunes?",
							"Planifica una escapada para 5 amigos desde Ginebra",
						],
		};
	}

	const hasEnough = Boolean(
		nextState.arrivalAirport ||
			nextState.origin ||
			nextState.groupSize ||
			nextState.startDate ||
			namedResorts.length > 0 ||
			intent !== "compare_resorts" ||
			nextState.priority !== "balanced",
	);
	if (!hasEnough) {
		return {
			action: "clarify",
			intent,
			clarifyReply:
				lang === "en"
					? "Tell me the arrival airport, dates and group size. I will not assume a departure city."
					: "Dime el aeropuerto de llegada, fechas y cuántos sois. No asumo ciudad de salida.",
			tripState: nextState,
			resortIds: [],
			namedResorts,
			compareDates: [],
			quickReplies:
				lang === "en"
					? [
							"Not sure where to ski from Geneva, 5 people, March",
							"Which day is cheapest from GVA to Chamonix?",
							"Group decision for 5 friends",
						]
					: [
							"No sé dónde esquiar desde Ginebra, 5 personas, marzo",
							"¿Qué día me sale mejor de GVA a Chamonix?",
							"Decidir en grupo para 5 amigos",
						],
		};
	}

	if (!nextState.groupSize) nextState.groupSize = 5;
	if (!nextState.nights) nextState.nights = 4;
	if (!nextState.startDate || !nextState.endDate) {
		const dates = nextUpcomingSkiDates(monthHint, nextState.nights);
		nextState.startDate = dates.startDate;
		nextState.endDate = dates.endDate;
	}

	const airport = resolveArrivalAirport(nextState.arrivalAirport);
	const catalogForAirport = airport?.iata
		? RESORTS_CATALOG.filter((r) => r.airportCode === airport.iata)
		: [];
	const picked = (
		catalogForAirport.length >= 2
			? catalogForAirport
			: pickFallbackResorts(nextState.priority ?? "balanced", prev.lastResortIds ?? [])
	).slice(0, 3);

	const compareDates =
		intent === "compare_days"
			? saturdayMondayAround(nextState.startDate, nextState.nights)
			: [];

	return {
		action: "quote",
		intent,
		clarifyReply: "",
		tripState: {
			...nextState,
			lastResortIds: picked.map((r) => r.id),
		},
		resortIds: picked.map((r) => r.id),
		namedResorts,
		compareDates,
		quickReplies: followUpQuickReplies(lang, nextState),
	};
}

function followUpQuickReplies(lang: "es" | "en", state: TripState): string[] {
	const chips =
		lang === "en"
			? ["Saturday vs Monday", "Best après-ski & events"]
			: ["Sábado vs lunes", "Mejor après-ski y eventos"];
	if (!state.groupSize) {
		chips.push(lang === "en" ? "We are 6" : "Somos 6");
	}
	return chips;
}

function followUpQuestion(
	userQuery: string,
	tripState: TripState,
	lang: "es" | "en",
): string {
	const datesKnown =
		Boolean(tripState.startDate && tripState.endDate) ||
		queryHasExplicitDatesOrDuration(userQuery);
	if (datesKnown) {
		return lang === "en"
			? "Want to compare Saturday vs Monday transfer savings, or open one of these for the slope video and après-ski?"
			: "¿Comparamos el ahorro de sábado vs lunes, o abrimos una de estas para el vídeo de pistas y el après-ski?";
	}
	return lang === "en"
		? "How many days are you going, and do you care more about a short transfer or après-ski?"
		: "¿Cuántos días vais, y os importa más un transfer corto o el après-ski?";
}

function rewriteDaysFollowUp(
	verdict: string,
	userQuery: string,
	tripState: TripState,
	lang: "es" | "en",
): string {
	const datesKnown =
		Boolean(tripState.startDate && tripState.endDate) ||
		queryHasExplicitDatesOrDuration(userQuery);
	if (!datesKnown) return verdict;
	const next = followUpQuestion(userQuery, tripState, lang);
	const stripped = verdict
		.replace(/\s*How many days are you (?:planning to spend on the slopes|going)[^?]*\?/gi, "")
		.replace(/\s*¿Cuántos días (?:vais|vais a pasar)[^?]*\?/gi, "")
		.trim();
	if (/saturday vs monday|sábado vs lunes|slope video|vídeo de pistas/i.test(stripped)) {
		return stripped;
	}
	return `${stripped} ${next}`.trim();
}

export async function runPlannerExtraction(params: {
	query: string;
	history: ChatTurn[];
	tripState: TripState;
	lang: "es" | "en";
	ai?: Ai;
}): Promise<PlannerExtraction> {
	const { query, history, tripState, lang, ai } = params;
	const fallback = deterministicFallbackParse(query, tripState, lang);

	if (!ai) return fallback;

	const todayIso = new Date().toISOString().slice(0, 10);

	const systemPrompt = `You are Phase 1 of an Alpine group ski trip planner. Extract structured trip intent.
Catalog:
${RESORT_SUMMARY_LINE}

Rules:
- Detect intent: compare_resorts (where to ski), compare_days (which day is cheapest), group_share (group trip planning).
- arrivalAirport is the ARRIVAL airport in the Alps (GVA, GNB, LYS, INN, SZG, BGY, MXP...). If the user says "from Geneva/Ginebra/saliendo desde Ginebra", that is the arrival airport, NEVER a Spanish departure city.
- Do NOT ask for a departure city or flights. Rank resorts from group, dates, skill, vibe, country and snow.
- If the user names ANY Alps2Alps resort (Zermatt, Laax, Ischgl, Cortina...), put those names in namedResorts.
- If the user pastes several date options, pick the most mentioned window and explain in pollNote (${lang === "en" ? "English" : "Spanish"}).
- Choose action="quote" whenever airport, dates, group size, named resorts, or a starter mode is present.
- ONLY choose action="clarify" on bare greetings or when the user is about to paste a poll without including it.
- Reply fields clarifyReply and pollNote MUST be in ${lang === "en" ? "English" : "Spanish"} only.
- Return ONLY valid JSON.`;

	const userPayload = `Today: ${todayIso}\nPrevious state: ${JSON.stringify(tripState)}\nUser message: ${query}`;

	const messages = [
		{ role: "system" as const, content: systemPrompt },
		...history.slice(-6),
		{ role: "user" as const, content: userPayload },
	];

	try {
		const res = (await (ai.run as Function)(
			AI_MODEL,
			{
				messages,
				temperature: 0.1,
				max_tokens: 320,
				response_format: {
					type: "json_schema",
					json_schema: {
						name: "ski_extract",
						schema: {
							type: "object",
							properties: {
								action: { type: "string", enum: ["clarify", "quote"] },
								intent: {
									type: "string",
									enum: ["compare_resorts", "compare_days", "group_share"],
								},
								clarifyReply: { type: "string" },
								pollNote: { type: "string" },
								origin: { type: "string" },
								arrivalAirport: { type: "string" },
								startDate: { type: "string" },
								endDate: { type: "string" },
								nights: { type: "integer" },
								groupSize: { type: "integer" },
								priority: {
									type: "string",
									enum: [
										"balanced",
										"budget",
										"short-transfer",
										"apres-ski",
										"powder",
									],
								},
								resortIds: {
									type: "array",
									items: { type: "string" },
								},
								namedResorts: {
									type: "array",
									items: { type: "string" },
								},
							},
							required: ["action", "intent"],
						},
					},
				},
			},
			{
				extraHeaders: {
					"x-session-affinity": `alps2alps-extract-${lang}-v4`,
				},
			},
		)) as { response?: string | Record<string, unknown> };

		let parsed: Record<string, unknown> | null = null;
		if (res?.response && typeof res.response === "object") {
			parsed = res.response;
		} else if (typeof res?.response === "string") {
			const m = res.response.match(/\{[\s\S]*\}/);
			if (m) parsed = JSON.parse(m[0]) as Record<string, unknown>;
		}
		if (!parsed) return fallback;

		const validIds = new Set(RESORTS_CATALOG.map((r) => r.id));
		const action =
			parsed.action === "clarify" || fallback.action === "clarify"
				? "clarify"
				: "quote";
		const intent: PlannerIntent =
			parsed.intent === "compare_days" ||
			parsed.intent === "group_share" ||
			parsed.intent === "compare_resorts"
				? parsed.intent
				: fallback.intent;

		const parsedAirport =
			typeof parsed.arrivalAirport === "string"
				? resolveArrivalAirport(parsed.arrivalAirport)
				: null;
		const queryAirport = extractArrivalAirportFromQuery(query);

		const explicitDates = extractExplicitTripDates(query, todayIso);
		const mergedState: TripState = {
			...fallback.tripState,
			origin:
				typeof parsed.origin === "string" && parsed.origin.trim()
					? parsed.origin.trim()
					: fallback.tripState.origin,
			arrivalAirport:
				queryAirport?.iata ||
				parsedAirport?.iata ||
				fallback.tripState.arrivalAirport ||
				tripState.arrivalAirport,
			startDate:
				explicitDates?.startDate ||
				(typeof parsed.startDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(parsed.startDate)
					? parsed.startDate
					: fallback.tripState.startDate),
			endDate:
				explicitDates?.endDate ||
				(typeof parsed.endDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(parsed.endDate)
					? parsed.endDate
					: fallback.tripState.endDate),
			nights:
				explicitDates?.nights ||
				(typeof parsed.nights === "number" && parsed.nights >= 2 && parsed.nights <= 10
					? Math.round(parsed.nights)
					: fallback.tripState.nights),
			groupSize:
				typeof parsed.groupSize === "number" &&
				parsed.groupSize >= 1 &&
				parsed.groupSize <= 16
					? Math.round(parsed.groupSize)
					: fallback.tripState.groupSize,
			priority:
				typeof parsed.priority === "string" &&
				["balanced", "budget", "short-transfer", "apres-ski", "powder"].includes(
					parsed.priority,
				)
					? (parsed.priority as TripPriority)
					: fallback.tripState.priority,
			intent,
		};

		if (queryAirport?.iata) mergedState.arrivalAirport = queryAirport.iata;
		if (extractDepartureCityFromQuery(query)) {
			mergedState.origin = extractDepartureCityFromQuery(query) ?? mergedState.origin;
		}

		const namedFromAi = Array.isArray(parsed.namedResorts)
			? parsed.namedResorts.map((n) => String(n).trim()).filter(Boolean)
			: [];
		const namedResorts = Array.from(
			new Set([...fallback.namedResorts, ...namedFromAi, ...(mergedState.namedResorts ?? [])]),
		);
		mergedState.namedResorts = namedResorts;

		if (action === "quote") {
			if (!mergedState.groupSize) mergedState.groupSize = 5;
			if (!mergedState.nights) mergedState.nights = 4;
			if (!mergedState.startDate || mergedState.startDate < todayIso) {
				const d = nextUpcomingSkiDates(undefined, mergedState.nights);
				mergedState.startDate = d.startDate;
				mergedState.endDate = d.endDate;
			}
			if (!mergedState.endDate || mergedState.endDate <= mergedState.startDate) {
				mergedState.endDate = addDays(mergedState.startDate, mergedState.nights);
			}
		}

		const uniqueAiIds = Array.from(
			new Set(
				(Array.isArray(parsed.resortIds) ? parsed.resortIds : [])
					.map((id) => String(id).trim())
					.filter((id) => validIds.has(id)),
			),
		).slice(0, 4);

		let resortIds: string[] = [];
		if (action === "quote") {
			resortIds = uniqueAiIds.length > 0 ? [...uniqueAiIds] : [...fallback.resortIds];
			if (resortIds.length < 3 && namedResorts.length === 0) {
				const extras = pickFallbackResorts(
					mergedState.priority ?? "balanced",
					resortIds,
				);
				for (const r of extras) {
					if (resortIds.length >= 3) break;
					if (!resortIds.includes(r.id)) resortIds.push(r.id);
				}
			}
			mergedState.lastResortIds = resortIds;
		}

		return {
			action,
			intent,
			clarifyReply:
				typeof parsed.clarifyReply === "string" &&
				parsed.clarifyReply.trim() &&
				!(lang === "en" && looksSpanish(parsed.clarifyReply))
					? parsed.clarifyReply.trim()
					: fallback.clarifyReply,
			pollNote:
				typeof parsed.pollNote === "string" && parsed.pollNote.trim()
					? parsed.pollNote.trim()
					: undefined,
			tripState: mergedState,
			resortIds,
			namedResorts,
			compareDates:
				intent === "compare_days" && mergedState.startDate
					? saturdayMondayAround(mergedState.startDate, mergedState.nights ?? 4)
					: [],
			quickReplies: followUpQuickReplies(lang, mergedState),
		};
	} catch {
		return fallback;
	}
}

function verifiedPerPerson(t: TripOptionCard): number | null {
	if (t.transfer.totalPriceEur === null) return null;
	const transferPp = t.transfer.totalPriceEur / Math.max(1, t.groupSize);
	const rentalPp = t.rental.pricePerPersonEur ?? 0;
	return Math.round((transferPp + rentalPp) * 100) / 100;
}

export async function rankTripsAndBuildVerdict(params: {
	trips: TripOptionCard[];
	tripState: TripState;
	pollNote?: string;
	userQuery: string;
	lang: "es" | "en";
	ai?: Ai;
}): Promise<{
	rankedTrips: TripOptionCard[];
	recommendedId: string | null;
	verdict: string;
}> {
	const { trips, tripState, pollNote, userQuery, lang, ai } = params;
	if (trips.length === 0) {
		return {
			rankedTrips: [],
			recommendedId: null,
			verdict:
				lang === "en"
					? "I couldn't fetch live options right now. Try adjusting dates or arrival airport."
					: "No pude obtener cotizaciones en vivo ahora mismo. Prueba ajustando fechas o aeropuerto de llegada.",
		};
	}

	const isEn = lang === "en";
	const successful = trips.filter(
		(t) => t.transfer.live && t.transfer.totalPriceEur !== null,
	);
	const failed = trips.filter(
		(t) => !t.transfer.live || t.transfer.totalPriceEur === null,
	);

	if (successful.length === 0) {
		return {
			rankedTrips: attachHonestTradeoffs(
				trips.map((t) => ({
					...t,
					recommended: false,
					unavailable: true,
					badgeLabel: isEn ? "Transfer unavailable" : "Transfer no disponible",
				})),
				lang,
			),
			recommendedId: null,
			verdict:
				lang === "en"
					? "Alps2Alps did not return a live transfer price for these resorts. I will not recommend a failed quote as #1."
					: "Alps2Alps no devolvió precio de transfer en vivo para estas estaciones. No recomiendo como #1 una cotización fallida.",
		};
	}

	const named = (tripState.namedResorts ?? []).map((n) =>
		n.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, ""),
	);
	const preRanked = successful.every((t) => typeof t.rank === "number" && t.rank > 0);
	const rankedSuccess = preRanked
		? successful.slice().sort((a, b) => (a.rank ?? 99) - (b.rank ?? 99))
		: successful.slice().sort((a, b) => {
				const aNamed = named.some(
					(n) =>
						a.resortName.toLowerCase().includes(n) ||
						a.resortId.includes(n.replace(/\s+/g, "-")),
				);
				const bNamed = named.some(
					(n) =>
						b.resortName.toLowerCase().includes(n) ||
						b.resortId.includes(n.replace(/\s+/g, "-")),
				);
				if (aNamed !== bNamed) return aNamed ? -1 : 1;
				const priceA = a.transfer.totalPriceEur ?? 99999;
				const priceB = b.transfer.totalPriceEur ?? 99999;
				if (tripState.priority === "short-transfer") {
					return (
						a.transfer.durationMinutes - b.transfer.durationMinutes ||
						priceA - priceB
					);
				}
				return priceA - priceB;
			});

	const winner = rankedSuccess[0];
	const annotatedSuccess: TripOptionCard[] = preRanked
		? rankedSuccess.map((t, idx) => ({
				...t,
				recommended: idx === 0,
				unavailable: false,
			}))
		: rankedSuccess.map((t, idx) => {
				if (idx === 0) {
					const namedWinner = named.some(
						(n) =>
							t.resortName.toLowerCase().includes(n) ||
							t.resortId.includes(n.replace(/\s+/g, "-")),
					);
					return {
						...t,
						recommended: true,
						unavailable: false,
						badgeLabel: namedWinner
							? isEn
								? "Recommended · Requested resort"
								: "Recomendada · Estación pedida"
							: isEn
								? "Recommended · Best transfer price"
								: "Recomendada · Mejor precio de transfer",
					};
				}
				return {
					...t,
					recommended: false,
					unavailable: false,
					badgeLabel:
						t.transfer.durationMinutes ===
						Math.min(...rankedSuccess.map((x) => x.transfer.durationMinutes))
							? isEn
								? "Shortest transfer"
								: "Transfer más corto"
							: isEn
								? "Alternative"
								: "Alternativa",
				};
			});

	const annotatedFailed: TripOptionCard[] = failed.map((t) => ({
		...t,
		recommended: false,
		unavailable: true,
		badgeLabel: isEn ? "Transfer unavailable" : "Transfer no disponible",
	}));

	const annotated = attachHonestTradeoffs(
		[...annotatedSuccess, ...annotatedFailed],
		lang,
	);
	const winnerCard = annotated.find((t) => t.resortId === winner.resortId) ?? annotated[0];
	const wPrice =
		winner.transfer.totalPriceEur !== null
			? formatEur(winner.transfer.totalPriceEur, lang)
			: null;
	const wSnowText =
		winner.snow.snow7dCm !== null && winner.snow.snow7dCm > 0
			? `+${winner.snow.snow7dCm} cm`
			: winner.snow.summary;

	const fromLabel = winner.originLabel
		? isEn
			? ` from ${winner.originLabel}`
			: ` desde ${winner.originLabel}`
		: "";
	const airportLabel = winner.airportCode || tripState.arrivalAirport || "";
	const vibeNote = wantsVibeOrEvents(userQuery)
		? ` ${eventsDigest(annotated, lang)}`
		: "";

	const runnerUp = annotated.find((t) => t.resortId !== winner.resortId && !t.unavailable);
	const followUp = followUpQuestion(userQuery, tripState, lang);
	const reasonBit = winner.rankReason ? ` (${winner.rankReason.toLowerCase()})` : "";
	const shortTradeoff = isEn
		? winner.transfer.durationMinutes >= 180
			? `${winner.resortName} has a longer transfer (${Math.round(winner.transfer.durationMinutes / 60)}h), so it pays off on 4+ day trips.`
			: `${winner.resortName} fits best${reasonBit}.`
		: winner.transfer.durationMinutes >= 180
			? `${winner.resortName} tiene un transfer más largo (${Math.round(winner.transfer.durationMinutes / 60)} h), así que compensa mejor en viajes de 4+ días.`
			: `${winner.resortName} encaja mejor${reasonBit}.`;
	const fallbackVerdict = isEn
		? `${pollNote ? `${pollNote} ` : ""}I'd start with **${winner.resortName}**${runnerUp ? ` and keep ${runnerUp.resortName} as the backup` : ""}. ${shortTradeoff} ${followUp}`
		: `${pollNote ? `${pollNote} ` : ""}Yo empezaría por **${winner.resortName}**${runnerUp ? ` y dejaría ${runnerUp.resortName} como alternativa` : ""}. ${shortTradeoff} ${followUp}`;

	if (!ai) {
		return {
			rankedTrips: annotated,
			recommendedId: winner.resortId,
			verdict: rewriteDaysFollowUp(fallbackVerdict, userQuery, tripState, lang),
		};
	}

	const factsSummary = annotated
		.map((t, i) => {
			const verified = verifiedPerPerson(t);
			const transfer =
				t.transfer.totalPriceEur !== null
					? `${formatEur(t.transfer.totalPriceEur, lang)} total`
					: "UNAVAILABLE";
			const rental =
				t.rental.pricePerPersonEur !== null
					? `${formatEur(t.rental.pricePerPersonEur, lang)}/p`
					: "unavailable";
			const events = (t.matchingEvents ?? [])
				.map((ev) => `${ev.name}${ev.datesLabel ? ` (${ev.datesLabel})` : ""}`)
				.join("; ") || "none dated";
			return `${i + 1}. ${t.resortName} [${t.badgeLabel}] | airport:${t.airportCode} (${t.transfer.durationMinutes}m) | transfer:${transfer} | rental:${rental} | verifiedPp:${verified ?? "n/a"} | snowNext7d:${t.snow.snow7dCm ?? 0}cm | unavailable:${Boolean(t.unavailable)} | earlyPickup:${t.earlyFlightWarning?.estimatedPickupTime ?? "none"} | tradeoff:${t.honestTradeoff ?? ""} | events:${events} | apres:${(t.apresSkiSpots ?? []).slice(0, 3).join(", ")}`;
		})
		.join("\n");

	try {
		const res = (await (ai.run as Function)(
			AI_MODEL,
			{
				messages: [
					{
						role: "system",
						content: isEn
							? `You are a friend who skis, helping a group pick a resort. Reply ONLY in English. Write 2-3 short natural sentences based ONLY on the verified live quotes below. Pick 1-2 favourites and name the #1 in **bold**. Call out one honest trade-off, for example a long transfer on a short trip. If events or après-ski on their dates are listed, mention one naturally. If the user already gave dates or a duration, NEVER ask how many days they are going. End with one natural follow-up such as comparing Saturday vs Monday, or opening a resort for the slope video and après-ski. Never recommend a resort marked unavailable. NEVER invent numbers.`
							: `Eres un amigo que esquía y ayuda a un grupo a elegir estación. Responde SOLO en español. Escribe 2-3 frases cortas y naturales basadas ÚNICAMENTE en las cotizaciones reales. Elige 1-2 favoritas y nombra la #1 en **negrita**. Menciona un trade-off honesto, por ejemplo un transfer largo en un viaje corto. Si hay eventos o après-ski en sus fechas, menciónalo con naturalidad. Si el usuario ya dio fechas o duración, NUNCA preguntes cuántos días van. Termina con una pregunta natural como comparar sábado vs lunes, o abrir una estación para el vídeo de pistas y el après-ski. Nunca recomiendes una estación unavailable. NUNCA inventes cifras.`,
					},
					{
						role: "user",
						content: `User asked: "${userQuery}"${pollNote ? `\nWhatsApp poll note: ${pollNote}` : ""}\nArrival airport: ${airportLabel}\nDates: ${winner.startDate} to ${winner.endDate} (${winner.groupSize} pax)\nVerified live quotes:\n${factsSummary}`,
					},
				],
				temperature: 0.2,
				max_tokens: 260,
			},
			{
				extraHeaders: {
					"x-session-affinity": `alps2alps-verdict-${lang}-v4`,
				},
			},
		)) as { response?: string };

		let aiText =
			typeof res?.response === "string" ? res.response.trim() : "";
		if (aiText && !/[.!?]$/.test(aiText)) {
			const lastPunct = Math.max(
				aiText.lastIndexOf("."),
				aiText.lastIndexOf("!"),
				aiText.lastIndexOf("?"),
			);
			if (lastPunct > 40) {
				aiText = aiText.slice(0, lastPunct + 1).trim();
			} else {
				aiText = "";
			}
		}
		if (/últimos 7 días|last 7 days/i.test(aiText)) {
			aiText = fallbackVerdict;
		}
		if (isEn && looksSpanish(aiText)) {
			aiText = fallbackVerdict;
		}
		if (!isEn && /\b(the|and|with|from|your)\b/i.test(aiText) && !/[áéíóúñ¿¡]/i.test(aiText) && aiText.length > 40) {
			// keep Spanish fallback if the model answered in English
			if (!/\b(para|desde|os recomiendo|transfer)\b/i.test(aiText)) {
				aiText = fallbackVerdict;
			}
		}
		let verdict = aiText.length > 25 ? aiText : fallbackVerdict;
		if (wantsVibeOrEvents(userQuery) && !/event|festival|après|apres|fiesta|ambiente/i.test(verdict)) {
			verdict = `${verdict} ${eventsDigest(annotated, lang)}`;
		}
		verdict = rewriteDaysFollowUp(verdict, userQuery, tripState, lang);
		return {
			rankedTrips: annotated,
			recommendedId: winner.resortId,
			verdict,
		};
	} catch {
		return {
			rankedTrips: annotated,
			recommendedId: winner.resortId,
			verdict: rewriteDaysFollowUp(fallbackVerdict, userQuery, tripState, lang),
		};
	}
}

export function buildDayComparisonVerdict(
	comparison: DayComparison,
	lang: "es" | "en",
): string {
	const cheapest = comparison.days.find(
		(d) => d.startDate === comparison.cheapestStartDate,
	);
	if (!cheapest || cheapest.totalPriceEur === null) {
		return lang === "en"
			? "I could not get live transfer prices for those days."
			: "No pude obtener precios de transfer en vivo para esos días.";
	}
	const others = comparison.days
		.filter((d) => d.startDate !== cheapest.startDate && d.totalPriceEur !== null)
		.map((d) => `${d.weekdayLabel}: ${formatEur(d.totalPriceEur!, lang)}`)
		.join(" · ");
	const savings =
		comparison.savingsTotalEur !== null
			? lang === "en"
				? ` You save ${formatEur(comparison.savingsTotalEur, lang)} total (${formatEur(comparison.savingsPerPersonEur ?? 0, lang)} per person).`
				: ` Ahorráis ${formatEur(comparison.savingsTotalEur, lang)} en total (${formatEur(comparison.savingsPerPersonEur ?? 0, lang)} por persona).`
			: "";
	return lang === "en"
		? `Same route into **${comparison.resortName}**. **${cheapest.weekdayLabel}** is the cheaper start.${savings} Want me to lock that day in?`
		: `Misma ruta hacia **${comparison.resortName}**. El día más barato para salir es **${cheapest.weekdayLabel}**.${savings} ¿Lo dejamos cerrado?`;
}
