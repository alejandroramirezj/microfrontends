import type { TripOptionCard } from "./apis";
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

export interface PlannerExtraction {
	action: "clarify" | "quote";
	clarifyReply: string;
	pollNote?: string;
	tripState: TripState;
	resortIds: string[]; // Always 3 when action === "quote"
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
	}
	if (month < now.getUTCMonth() + 1) {
		year += 1;
	}
	const probe = new Date(Date.UTC(year, month - 1, 12, 12, 0, 0));
	const dow = probe.getUTCDay();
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
): PlannerExtraction {
	const norm = query
		.toLowerCase()
		.normalize("NFD")
		.replace(/[\u0300-\u036f]/g, "");

	const nextState: TripState = { ...prev };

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

	const paxMatch =
		norm.match(/\b(\d{1,2})\s*(?:amigos|personas|pax|esquiadores|friends|people)\b/) ||
		norm.match(/\bsomos\s*(\d{1,2})\b/) ||
		norm.match(/\bwe are\s*(\d{1,2})\b/) ||
		norm.match(/\bgroup of\s*(\d{1,2})\b/);
	if (paxMatch) {
		const n = Number.parseInt(paxMatch[1], 10);
		if (n >= 1 && n <= 16) nextState.groupSize = n;
	}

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
	if (isoMatches && isoMatches.length >= 2) {
		nextState.startDate = isoMatches[0];
		nextState.endDate = isoMatches[1];
	} else if (monthHint || (!nextState.startDate && (nextState.origin || nextState.groupSize))) {
		const dates = nextUpcomingSkiDates(monthHint, nextState.nights ?? 4);
		nextState.startDate = dates.startDate;
		nextState.endDate = dates.endDate;
	}

	if (/\b(barato|economico|presupuesto bajo|budget|cheaper|cheap)\b/.test(norm)) {
		nextState.priority = "budget";
	} else if (/\b(poco coche|menos transfer|cerca|corto|short transfer|shorter transfer|close)\b/.test(norm)) {
		nextState.priority = "short-transfer";
	} else if (/\b(fiesta|apres|apresski|marcha|party|nightlife)\b/.test(norm)) {
		nextState.priority = "apres-ski";
	} else if (/\b(nieve|polvo|powder|glaciar)\b/.test(norm)) {
		nextState.priority = "powder";
	} else if (!nextState.priority) {
		nextState.priority = "balanced";
	}

	// Only clarify if user explicitly says they're about to paste WhatsApp dates without giving them yet
	if (
		/\b(te pego|pego las fechas|paste our whatsapp|paste.*poll)\b/.test(norm) &&
		query.length < 75 &&
		!isoMatches
	) {
		return {
			action: "clarify",
			clarifyReply:
				lang === "en"
					? "Paste your WhatsApp poll or messages right here. I'll count which weekend has the most votes and pull live Alps2Alps quotes for your group."
					: "Pega aquí tal cual los mensajes o la encuesta de WhatsApp. Cuento qué finde tiene más votos y os cotizo 3 opciones reales en Alps2Alps al momento.",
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

	const hasEnough = Boolean(
		nextState.origin ||
			nextState.groupSize ||
			nextState.startDate ||
			nextState.priority !== "balanced",
	);
	if (!hasEnough) {
		return {
			action: "clarify",
			clarifyReply:
				lang === "en"
					? "Tell me your departure city, rough dates, group size, and what matters most (budget, short transfer, or après-ski)."
					: "Dime desde qué ciudad salís, fechas aproximadas, cuántos sois y qué priorizáis (precio, poco transfer o fiesta).",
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

	const wantsFreshSet = /\b(mas barato|menos transfer|mas fiesta|otras|otra|cheaper|shorter|more)\b/.test(
		norm,
	);
	const picked = pickFallbackResorts(
		nextState.priority ?? "balanced",
		wantsFreshSet ? prev.lastResortIds ?? [] : [],
	).slice(0, 3);

	return {
		action: "quote",
		clarifyReply: "",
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

/**
 * PHASE 1: Extract intent, WhatsApp poll winner (if pasted), trip parameters, and 3 candidate resorts.
 */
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

	const systemPrompt = `You are Phase 1 of an Alpine group ski trip planner. Extract structured trip intent and pick EXACTLY 3 distinct resort IDs from this catalog:
${RESORT_SUMMARY_LINE}

Rules:
- If the user pastes a WhatsApp poll or group chat with multiple dates/votes, count which date window has the most attendees, set startDate/endDate/groupSize to that winning option, and explain briefly in "pollNote" (in ${lang === "en" ? "English" : "Spanish"}).
- Choose action="quote" IMMEDIATELY whenever origin, month/dates, group size, OR priority is present (pick a concrete future Thursday–Monday window if only a month is given).
- ONLY choose action="clarify" on bare greetings or when the user says they are about to paste a WhatsApp poll without including it yet.
- Always return 3 distinct resortIds for action="quote" so the user gets a balanced 3-card comparison (1 best fit + 2 strong trade-offs).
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
				max_tokens: 240,
				response_format: {
					type: "json_schema",
					json_schema: {
						name: "ski_extract",
						schema: {
							type: "object",
							properties: {
								action: { type: "string", enum: ["clarify", "quote"] },
								clarifyReply: { type: "string" },
								pollNote: { type: "string" },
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
							},
							required: ["action", "resortIds"],
						},
					},
				},
			},
			{
				extraHeaders: {
					"x-session-affinity": `alps2alps-extract-${lang}-v2`,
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

		// Guarantee EXACTLY 3 distinct resorts when quoting
		const uniqueAiIds = Array.from(
			new Set(
				(Array.isArray(parsed.resortIds) ? parsed.resortIds : [])
					.map((id) => String(id).trim())
					.filter((id) => validIds.has(id)),
			),
		).slice(0, 3);

		let resortIds: string[] = [];
		if (action === "quote") {
			resortIds = [...uniqueAiIds];
			if (resortIds.length < 3) {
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
			clarifyReply:
				typeof parsed.clarifyReply === "string" && parsed.clarifyReply.trim()
					? parsed.clarifyReply.trim()
					: fallback.clarifyReply,
			pollNote:
				typeof parsed.pollNote === "string" && parsed.pollNote.trim()
					? parsed.pollNote.trim()
					: undefined,
			tripState: mergedState,
			resortIds,
			quickReplies: fallback.quickReplies,
		};
	} catch {
		return fallback;
	}
}

function approxTotalPerPerson(t: TripOptionCard): number {
	const transferPp =
		t.transfer.totalPriceEur !== null
			? Math.round(t.transfer.totalPriceEur / Math.max(1, t.groupSize))
			: 95;
	const rentalPp = t.rental.pricePerPersonEur ?? 80;
	const stayFlights =
		t.stayAndFlights.flightPerPersonEur +
		t.stayAndFlights.hotelTotalPerPersonEur;
	return transferPp + rentalPp + stayFlights;
}

/**
 * PHASE 3: Deterministic ranking on REAL API numbers + grounded AI verdict.
 * Picks 1 clear winner ("Recomendada") and assigns comparative roles to the other 2.
 */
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
					? "I couldn't fetch live options right now. Try adjusting dates or origin."
					: "No pude obtener cotizaciones en vivo ahora mismo. Prueba ajustando fechas u origen.",
		};
	}

	const isEn = lang === "en";
	const priority = tripState.priority ?? "balanced";

	// Score each trip using REAL live API numbers
	const metrics = trips.map((t) => {
		const totalPp = approxTotalPerPerson(t);
		const dur = t.transfer.durationMinutes;
		const snow = t.snow.snow7dCm ?? 0;
		const apres = t.apresSkiScore;
		return { t, totalPp, dur, snow, apres };
	});

	const minPrice = Math.min(...metrics.map((m) => m.totalPp));
	const minDur = Math.min(...metrics.map((m) => m.dur));
	const maxSnow = Math.max(...metrics.map((m) => m.snow));

	const scored = metrics.map((m) => {
		const priceScore = Math.max(0, 100 - (m.totalPp - minPrice) * 0.6);
		const durScore = Math.max(0, 100 - (m.dur - minDur) * 0.7);
		const snowScore = Math.min(100, m.snow * 1.4);
		const apresScore = m.apres * 33;

		let total = 0;
		if (priority === "budget") {
			total = priceScore * 0.5 + durScore * 0.2 + snowScore * 0.15 + apresScore * 0.15;
		} else if (priority === "short-transfer") {
			total = durScore * 0.55 + priceScore * 0.2 + snowScore * 0.15 + apresScore * 0.1;
		} else if (priority === "apres-ski") {
			total = apresScore * 0.45 + snowScore * 0.25 + durScore * 0.15 + priceScore * 0.15;
		} else if (priority === "powder") {
			total = snowScore * 0.55 + apresScore * 0.15 + durScore * 0.15 + priceScore * 0.15;
		} else {
			total = priceScore * 0.28 + durScore * 0.27 + snowScore * 0.25 + apresScore * 0.2;
		}
		return { ...m, score: total };
	});

	scored.sort((a, b) => b.score - a.score);
	const winner = scored[0];

	// Assign winner + distinct comparative roles to the remaining cards
	const usedRoles = new Set<string>();
	const annotated: TripOptionCard[] = scored.map((m, idx) => {
		if (idx === 0) {
			return {
				...m.t,
				recommended: true,
				badgeLabel: isEn ? "Recommended · Best fit" : "Recomendada · Mejor encaje",
			};
		}

		let role = isEn ? "Alternative" : "Alternativa";
		if (m.dur === minDur && !usedRoles.has("transfer")) {
			role = isEn ? "Shortest transfer" : "Transfer más corto";
			usedRoles.add("transfer");
		} else if (m.totalPp === minPrice && !usedRoles.has("price")) {
			role = isEn ? "Best value" : "Más económica";
			usedRoles.add("price");
		} else if (m.snow === maxSnow && m.snow > 0 && !usedRoles.has("snow")) {
			role = isEn ? "Most snow" : "Más nieve";
			usedRoles.add("snow");
		} else if (m.apres === 3 && !usedRoles.has("apres")) {
			role = isEn ? "Top après-ski" : "Más après-ski";
			usedRoles.add("apres");
		} else if (!usedRoles.has("price")) {
			role = isEn ? "Balanced option" : "Opción equilibrada";
			usedRoles.add("price");
		}

		return {
			...m.t,
			recommended: false,
			badgeLabel: role,
		};
	});

	// Deterministic grounded fallback verdict (uses ONLY real live numbers)
	const wTransferPp =
		winner.t.transfer.totalPriceEur !== null
			? `${Math.round(winner.t.transfer.totalPriceEur / Math.max(1, winner.t.groupSize))} €/p`
			: null;
	const wSnowText =
		winner.t.snow.snow7dCm !== null && winner.t.snow.snow7dCm > 0
			? `+${winner.t.snow.snow7dCm} cm`
			: winner.t.snow.summary;

	const fallbackVerdict = isEn
		? `${pollNote ? `${pollNote} ` : ""}For ${winner.t.groupSize} from ${winner.t.originLabel} (${winner.t.startDate} to ${winner.t.endDate}), I recommend **${winner.t.resortName}** (~${winner.totalPp} €/p): ${wSnowText} forecast${wTransferPp ? ` and ${wTransferPp} Alps2Alps transfer` : ""}. You can also compare the other two options side-by-side below.`
		: `${pollNote ? `${pollNote} ` : ""}Para ${winner.t.groupSize} desde ${winner.t.originLabel} (${winner.t.startDate} al ${winner.t.endDate}), os recomiendo **${winner.t.resortName}** (~${winner.totalPp} €/p): ${wSnowText} previstos${wTransferPp ? ` y transfer Alps2Alps a ${wTransferPp}` : ""}. Abajo tienes las 3 opciones en fila para comparar y votar.`;

	if (!ai) {
		return {
			rankedTrips: annotated,
			recommendedId: winner.t.resortId,
			verdict: fallbackVerdict,
		};
	}

	// Grounded Phase 2 AI verdict: sees the EXACT live numbers and explains the recommendation naturally
	const factsSummary = annotated
		.map((t, i) => {
			const totalPp = approxTotalPerPerson(t);
			const transferPp =
				t.transfer.totalPriceEur !== null
					? `${Math.round(t.transfer.totalPriceEur / Math.max(1, t.groupSize))}€/p (${t.transfer.totalPriceEur}€ total)`
					: "ver web";
			const rentalPp =
				t.rental.pricePerPersonEur !== null
					? `${t.rental.pricePerPersonEur}€/p`
					: "ver web";
			return `${i + 1}. ${t.resortName} [${t.badgeLabel}] | airport:${t.airportCode} (${t.transfer.durationMinutes}m) | transfer:${transferPp} | rental:${rentalPp} | snow7d:${t.snow.snow7dCm ?? 0}cm | approxTotal:${totalPp}€/p | earlyFlightAlert:${Boolean(t.earlyFlightWarning?.triggered)}`;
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
							? `Write a crisp, smart 2-sentence recommendation in English based ONLY on the verified live quotes below. Name the #1 recommended resort in **bold**, cite 1-2 concrete real numbers (transfer price/time or snow), and briefly contrast the trade-off of the other two. NEVER invent numbers or mention missing info.`
							: `Escribe una recomendación corta e inteligente de 2 frases en español basada ÚNICAMENTE en las cotizaciones reales verificadas abajo. Destaca la opción #1 recomendada en **negrita**, cita 1-2 datos reales concretos (transfer, duración o nieve) y contrasta brevemente las otras dos. NUNCA inventes cifras ni digas que faltan datos.`,
					},
					{
						role: "user",
						content: `User asked: "${userQuery}"${pollNote ? `\nWhatsApp poll note: ${pollNote}` : ""}\nDates: ${winner.t.startDate} to ${winner.t.endDate} (${winner.t.groupSize} pax from ${winner.t.originLabel})\nVerified live quotes:\n${factsSummary}`,
					},
				],
				temperature: 0.2,
				max_tokens: 260,
			},
			{
				extraHeaders: {
					"x-session-affinity": `alps2alps-verdict-${lang}-v3`,
				},
			},
		)) as { response?: string };

		let aiText =
			typeof res?.response === "string" ? res.response.trim() : "";
		// Guard against any truncated sentence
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
		return {
			rankedTrips: annotated,
			recommendedId: winner.t.resortId,
			verdict: aiText.length > 25 ? aiText : fallbackVerdict,
		};
	} catch {
		return {
			rankedTrips: annotated,
			recommendedId: winner.t.resortId,
			verdict: fallbackVerdict,
		};
	}
}
