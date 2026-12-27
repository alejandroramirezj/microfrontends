export type ChatFocus = "default" | "days" | "video" | "snow" | "events" | "share";

export function detectChatFocus(
	query: string,
	intent?: string | null,
): ChatFocus {
	const norm = query
		.toLowerCase()
		.normalize("NFD")
		.replace(/[\u0300-\u036f]/g, "");
	if (
		intent === "compare_days" ||
		/\b(saturday|monday|sabado|lunes|which day|que dia|cheapest day|sale mejor)\b/.test(
			norm,
		)
	) {
		return "days";
	}
	if (
		intent === "group_share" ||
		/\b(whatsapp|voting link|enlace|votar|share with|compart)\b/.test(norm)
	) {
		return "share";
	}
	if (/\b(slope|slopes|piste|pistas|video|webcam|see the mountain)\b/.test(norm)) {
		return "video";
	}
	if (/\b(snow|nieve|forecast|powder|weather|tiempo)\b/.test(norm)) {
		return "snow";
	}
	if (/\b(event|evento|festival|apres|apreski|party|fiesta)\b/.test(norm)) {
		return "events";
	}
	return "default";
}
