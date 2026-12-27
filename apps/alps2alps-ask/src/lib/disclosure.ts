export type ChatFocus = "default" | "days" | "video" | "snow" | "events" | "share";

export interface ChatFocusContext {
	isFollowUp?: boolean;
}

function normalizeQuery(query: string): string {
	return query
		.toLowerCase()
		.normalize("NFD")
		.replace(/[\u0300-\u036f]/g, "");
}

function isTripPlanningQuery(norm: string): boolean {
	return /\b(friends?|people|personas|amigos|geneva|ginebra|gva|where to ski|donde esquiar|not sure where|no se donde|jan(?:uary)?|enero|feb(?:ruary)?|febrero|mar(?:ch)?|marzo|apr(?:il)?|abril|\d{1,2}\s*[-–]\s*\d{1,2}|\d+\s*(?:days|dias|nights|noches))\b/.test(
		norm,
	);
}

function isNarrowDaysQuery(norm: string): boolean {
	return /\b(saturday|monday|sabado|lunes|which day|que dia|cheapest day|sale mejor|saturday vs monday|sabado vs lunes)\b/.test(
		norm,
	);
}

function isNarrowShareQuery(norm: string): boolean {
	return /\b(whatsapp|voting link|enlace|votar|share with|compart|send to whatsapp|enviar a whatsapp|group decision|decidir en grupo)\b/.test(
		norm,
	);
}

function isNarrowVideoQuery(norm: string): boolean {
	return /\b(show me|see the|ver las|muestra|slope|slopes|piste|pistas|video|webcam|see the mountain)\b/.test(
		norm,
	) && /\b(slope|slopes|piste|pistas|video|webcam|mountain|montana)\b/.test(norm);
}

function isNarrowSnowQuery(norm: string): boolean {
	return /\b(snow forecast|how's the snow|how is the snow|snow report|prevision|como esta la nieve|nieve ahora|powder report)\b/.test(
		norm,
	) || (
		/\b(snow|nieve|forecast|powder|weather|tiempo)\b/.test(norm) &&
		/\b(show|how's|how is|forecast|report|prevision|como)\b/.test(norm)
	);
}

function isNarrowEventsQuery(norm: string): boolean {
	return /\b(what events|which events|events on|show events|apres-ski|apres ski|que eventos|eventos hay|best apres)\b/.test(
		norm,
	);
}

export function detectChatFocus(
	query: string,
	intent?: string | null,
	ctx?: ChatFocusContext,
): ChatFocus {
	const norm = normalizeQuery(query);
	const followUp = Boolean(ctx?.isFollowUp);
	const tripPlanning = isTripPlanningQuery(norm);

	if (intent === "compare_days" || (isNarrowDaysQuery(norm) && (!tripPlanning || followUp))) {
		return "days";
	}
	if (intent === "group_share" || (isNarrowShareQuery(norm) && (!tripPlanning || followUp))) {
		return "share";
	}

	if (tripPlanning && !followUp) {
		return "default";
	}

	if (isNarrowVideoQuery(norm) || /\b(slope|slopes|piste|pistas|video|webcam|see the mountain)\b/.test(norm)) {
		if (followUp || !tripPlanning) return "video";
	}
	if (isNarrowSnowQuery(norm) || (followUp && /\b(snow|nieve|forecast|powder|weather|tiempo)\b/.test(norm))) {
		return "snow";
	}
	if (
		isNarrowEventsQuery(norm) ||
		(followUp && /\b(event|evento|festival|apres|apreski|party|fiesta)\b/.test(norm))
	) {
		return "events";
	}
	return "default";
}
