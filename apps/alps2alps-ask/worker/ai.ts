import {
	RESORTS_CATALOG,
	type TripPriority,
	pickFallbackResorts,
} from "./resorts";

export interface ChatTurn {
	role: "user" | "assistant";
	content: string;
}

export interface TripState {
	origin?: string;
	startDate?: string; // YYYY-MM-DD
	endDate?: string; // YYYY-MM-DD
	nights?: number;
	groupSize?: number;
	priority?: TripPriority;
	lastResortIds?: string[];
}

export interface PlannerDecision {
	action: "clarify" | "quote";
	reply: string;
	tripState: TripState;
	resortIds: string[];
	quickReplies: string[];
}

const AI_MODEL = "@cf/meta/llama-3.3-70b-instruct-fp8-fast";

const RESORT_SUMMARY_LINE = RESORTS_CATALOG.map(
	(r) =>
		`${r.id} (${r.name}, ${r.country}, airport:${r.airportCode}, transfer:${r.approxTransferMin}m, apres:${r.apresSki}/3, budgetTier:${r.budgetTier}/3, elev:${r.elevationM}m)`,
).join("\n");

function addDays(isoDate: string, days: number): string {
	const d = new Date(`${isoDate}T12:00:00Z`);
	d.setUTCDate(d.getUTCDate() + days);
	return d.toISOString().slice(0, 10);
}

function nextUpcomingSkiDates(monthHint?: number, nights = 4): {
	startDate: string;
	endDate: string;
} {
	const now = new Date();
	let year = now.getUTCFullYear();
	let month = monthHint ?? now.getUTCMonth() + 2; // 1-12
	if (month > 12) {
		month -= 12;
		year += 1;
	}
	// If requested month is already past this year, move to next year
	if (month < now.getUTCMonth() + 1) {
		year += 1;
	}
	// Pick a Thursday around mid-month (day 11-17) for classic 4-day ski getaway
	const probe = new Date(Date.UTC(year, month - 1, 12, 12, 0, 0));
	const dow = probe.getUTCDay(); // 0=Sun..4=Thu
	const diffToThu = (4 - dow + 7) % 7;
	probe.setUTCDate(probe.getUTCDate() + diffToThu);
	const startDate = probe.toISOString().slice(0, 10);
	const endDate = addDays(startDate, Math.max(2, Math.min(10, nights)));
	return { startDate, endDate };
}

function deterministicFallbackParse(
	query: string,
	prev: TripState,
	lang: "es" | "en",
): PlannerDecision {
	const norm = query
		.toLowerCase()
		.normalize("NFD")
		.replace(/[\u0300-\u036f]/g, "");

	const nextState: TripState = { ...prev };

	// Detect origin city
	for (const city of [
		"madrid",
		"barcelona",
		"malaga",
		"valencia",
		"bilbao",
		"sevilla",
		"alicante",
		"lisboa",
		"londres",
		"london",
		"paris",
	]) {
		if (norm.includes(city)) {
			nextState.origin = city.charAt(0).toUpperCase() + city.slice(1);
			break;
		}
	}

	// Detect group size
	const paxMatch =
		norm.match(/\b(\d{1,2})\s*(?:amigos|personas|pax|esquiadores|friends|people)\b/) ||
		norm.match(/\bsomos\s*(\d{1,2})\b/) ||
		norm.match(/\bgroup of\s*(\d{1,2})\b/);
	if (paxMatch) {
		const n = Number.parseInt(paxMatch[1], 10);
		if (n >= 1 && n <= 16) nextState.groupSize = n;
	}

	// Detect days/nights
	const daysMatch = norm.match(/\b(\d{1,2})\s*(?:dias|noches|days|nights)\b/);
	if (daysMatch) {
		const d = Number.parseInt(daysMatch[1], 10);
		if (d >= 2 && d <= 10) nextState.nights = d;
	}

	// Detect month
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

	// Detect explicit YYYY-MM-DD
	const isoMatches = query.match(/\b202\d-\d{2}-\d{2}\b/g);
	if (isoMatches && isoMatches.length >= 2) {
		nextState.startDate = isoMatches[0];
		nextState.endDate = isoMatches[1];
	} else if (monthHint || (!nextState.startDate && (nextState.origin || nextState.groupSize))) {
		const dates = nextUpcomingSkiDates(monthHint, nextState.nights ?? 4);
		nextState.startDate = dates.startDate;
		nextState.endDate = dates.endDate;
	}

	// Detect priority
	if (/\b(barato|economico|presupuesto bajo|budget|cheaper|cheap)\b/.test(norm)) {
		nextState.priority = "budget";
	} else if (/\b(poco coche|menos transfer|cerca|corto|short transfer|close)\b/.test(norm)) {
		nextState.priority = "short-transfer";
	} else if (/\b(fiesta|apres|apresski|marcha|party|nightlife)\b/.test(norm)) {
		nextState.priority = "apres-ski";
	} else if (/\b(nieve|polvo|powder|glaciar)\b/.test(norm)) {
		nextState.priority = "powder";
	} else if (!nextState.priority) {
		nextState.priority = "balanced";
	}

	// If user explicitly says they're about to paste WhatsApp dates
	if (/\b(pego|pegar|encuesta|whatsapp)\b/.test(norm) && !nextState.startDate && !paxMatch) {
		return {
			action: "clarify",
			reply:
				lang === "en"
					? "Paste your WhatsApp poll or messages right here. Tell me your departure city and roughly how many people you are so I can quote real Alps2Alps transfers."
					: "Pega aquí tal cual los mensajes o la encuesta de WhatsApp. Con la ciudad de salida, fechas aproximadas y cuántos sois te cotizo transfer y alquiler reales al momento.",
			tripState: nextState,
			resortIds: [],
			quickReplies:
				lang === "en"
					? [
							"5 friends from Madrid, 4 days in March",
							"4 friends from Barcelona, short transfer",
						]
					: [
							"5 amigos desde Madrid, 4 días en marzo",
							"4 amigos desde Barcelona, poco transfer",
						],
		};
	}

	const hasEnough = Boolean(nextState.origin || nextState.groupSize || nextState.startDate);
	if (!hasEnough) {
		return {
			action: "clarify",
			reply:
				lang === "en"
					? "To pull live Alps2Alps prices, tell me your departure city, rough dates, group size, and what matters most (budget, short transfer, or après-ski)."
					: "Para cotizar en vivo en Alps2Alps dime desde qué ciudad salís, fechas aproximadas, cuántos sois y qué priorizáis (precio, poco transfer o fiesta).",
			tripState: nextState,
			resortIds: [],
			quickReplies:
				lang === "en"
					? [
							"5 friends from Madrid, 4 days in March, good après-ski",
							"Short getaway from Málaga, minimal driving",
						]
					: [
							"5 amigos desde Madrid, 4 días en marzo, buen après-ski",
							"Escapada corta desde Málaga con poco coche",
						],
		};
	}

	if (!nextState.groupSize) nextState.groupSize = 5;
	if (!nextState.origin) nextState.origin = "Madrid";
	if (!nextState.nights) nextState.nights = 4;
	if (!nextState.startDate || !nextState.endDate) {
		const dates = nextUpcomingSkiDates(monthHint, nextState.nights);
		nextState.startDate = dates.startDate;
		nextState.endDate = dates.endDate;
	}

	const picked = pickFallbackResorts(
		nextState.priority ?? "balanced",
		/\b(mas|otra|otras|otro|more|other|cheaper|barato)\b/.test(norm)
			? prev.lastResortIds ?? []
			: [],
	).slice(0, 2);

	return {
		action: "quote",
		reply:
			lang === "en"
				? `Here are ${picked.length} live Alpine options for ${nextState.groupSize} from ${nextState.origin} (${nextState.startDate} to ${nextState.endDate}):`
				: `Aquí tienes ${picked.length} escapadas reales para ${nextState.groupSize} desde ${nextState.origin} (${nextState.startDate} al ${nextState.endDate}) con transfer, alquiler y nieve en vivo:`,
		tripState: {
			...nextState,
			lastResortIds: picked.map((r) => r.id),
		},
		resortIds: picked.map((r) => r.id),
		quickReplies:
			lang === "en"
				? ["Cheaper", "Shorter transfer", "We are 6", "More après-ski"]
				: ["Más barato", "Menos transfer", "Somos 6", "Más fiesta"],
	};
}

export async function runPlannerAI(params: {
	query: string;
	history: ChatTurn[];
	tripState: TripState;
	lang: "es" | "en";
	ai?: Ai;
}): Promise<PlannerDecision> {
	const { query, history, tripState, lang, ai } = params;
	const fallback = deterministicFallbackParse(query, tripState, lang);

	if (!ai) return fallback;

	const todayIso = new Date().toISOString().slice(0, 10);

	// 100% static system prompt for Workers AI Prompt Caching
	const systemPrompt =
		lang === "en"
			? `You are a concise, expert Alpine group ski trip planner powered by Alps2Alps real-time APIs.
NEVER invent prices, transfer durations, or snow numbers—the backend fetches all real numbers after your decision.
Choose action="quote" IMMEDIATELY whenever the user gives at least an origin city OR a month/timeframe OR group size (e.g. "5 friends from Madrid, 4 days in March" -> pick a concrete upcoming Thursday-to-Monday window in that month like 2027-03-11 to 2027-03-15 and quote right away; mention in "reply" that they can adjust exact dates).
ONLY choose action="clarify" if the message is empty/generic greeting ("hi") or explicitly says they are about to paste a WhatsApp poll ("I'll paste our WhatsApp dates").
Pick 2 or 3 resort IDs ONLY from this exact list:
${RESORT_SUMMARY_LINE}
Return ONLY valid JSON matching the schema. Keep "reply" to 1-2 crisp, natural sentences in English with zero hype.`
			: `Eres un planificador experto y directo de escapadas de esquí en grupo a los Alpes conectado a las APIs reales de Alps2Alps.
NUNCA inventes precios, duraciones de transfer ni cm de nieve: el backend consulta las APIs reales justo después de tu respuesta.
Elige action="quote" INMEDIATAMENTE siempre que el usuario dé al menos ciudad de salida, mes/fechas aproximadas o nº de personas (ej: "5 amigos desde Madrid, 4 días en marzo" -> elige automáticamente un jueves-lunes concreto de ese mes como 2027-03-11 al 2027-03-15 y cotiza YA; indica en "reply" que puedes ajustar las fechas exactas).
Elige action="clarify" ÚNICAMENTE si es un saludo genérico sin datos ("hola") o si el usuario dice explícitamente que va a pegar una encuesta de WhatsApp ("te pego las fechas de WhatsApp").
Elige 2 o 3 IDs de estación ÚNICAMENTE de esta lista exacta:
${RESORT_SUMMARY_LINE}
Devuelve SOLO JSON válido según el esquema. Mantén "reply" en 1-2 frases cortas, naturales y en español, sin exageraciones ni precios inventados.`;

	const userPayload = `Hoy es ${todayIso}. Estado previo del viaje: ${JSON.stringify(tripState)}\nMensaje del usuario: ${query}`;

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
				temperature: 0.15,
				max_tokens: 260,
				response_format: {
					type: "json_schema",
					json_schema: {
						name: "ski_planner_decision",
						schema: {
							type: "object",
							properties: {
								action: { type: "string", enum: ["clarify", "quote"] },
								reply: { type: "string" },
								origin: { type: "string" },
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
								quickReplies: {
									type: "array",
									items: { type: "string" },
								},
							},
							required: ["action", "reply", "resortIds"],
						},
					},
				},
			},
			{
				extraHeaders: {
					"x-session-affinity": `alps2alps-ask-${lang}-v1`,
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
			parsed.action === "clarify" && fallback.action === "clarify"
				? "clarify"
				: "quote";
		const mergedState: TripState = {
			...fallback.tripState,
			origin:
				typeof parsed.origin === "string" && parsed.origin.trim()
					? parsed.origin.trim()
					: fallback.tripState.origin,
			startDate:
				typeof parsed.startDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(parsed.startDate)
					? parsed.startDate
					: fallback.tripState.startDate,
			endDate:
				typeof parsed.endDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(parsed.endDate)
					? parsed.endDate
					: fallback.tripState.endDate,
			nights:
				typeof parsed.nights === "number" && parsed.nights >= 2 && parsed.nights <= 10
					? Math.round(parsed.nights)
					: fallback.tripState.nights,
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
		};

		// Guarantee valid future dates when quoting
		if (action === "quote") {
			if (!mergedState.groupSize) mergedState.groupSize = 5;
			if (!mergedState.origin) mergedState.origin = "Madrid";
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

		const aiResortIds = Array.isArray(parsed.resortIds)
			? parsed.resortIds
					.map((id) => String(id).trim())
					.filter((id) => validIds.has(id))
					.slice(0, 3)
			: [];

		const resortIds =
			action === "quote"
				? aiResortIds.length >= 2
					? aiResortIds
					: pickFallbackResorts(
							mergedState.priority ?? "balanced",
							tripState.lastResortIds ?? [],
						)
							.slice(0, 2)
							.map((r) => r.id)
				: [];

		if (resortIds.length > 0) {
			mergedState.lastResortIds = resortIds;
		}

		const quickReplies =
			Array.isArray(parsed.quickReplies) && parsed.quickReplies.length > 0
				? parsed.quickReplies.map((q) => String(q).trim()).filter(Boolean).slice(0, 4)
				: fallback.quickReplies;

		return {
			action,
			reply:
				typeof parsed.reply === "string" && parsed.reply.trim()
					? parsed.reply.trim()
					: fallback.reply,
			tripState: mergedState,
			resortIds,
			quickReplies,
		};
	} catch {
		return fallback;
	}
}
