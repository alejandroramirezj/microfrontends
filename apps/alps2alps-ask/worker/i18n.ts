export type Lang = "es" | "en";

export function parseLang(value?: string | null): Lang {
	return value?.toLowerCase().startsWith("en") ? "en" : "es";
}

export function langFromRequest(
	request: Request,
	url: URL,
	bodyLang?: string | null,
): Lang {
	if (bodyLang) return parseLang(bodyLang);
	const queryLang = url.searchParams.get("lang");
	if (queryLang) return parseLang(queryLang);
	const header = request.headers.get("Accept-Language") || "";
	if (header.toLowerCase().startsWith("en")) return "en";
	return "es";
}

const ERRORS = {
	rateLimit: {
		en: "You have reached the temporary query limit. Try again in a few minutes.",
		es: "Has alcanzado el límite temporal de consultas. Prueba en unos minutos.",
	},
	invalidJson: {
		en: "Invalid JSON",
		es: "JSON inválido",
	},
	emptyQuery: {
		en: "Write your Alps ski-trip question",
		es: "Escribe tu consulta de escapada a los Alpes",
	},
	streamFailed: {
		en: "I could not complete the live query.",
		es: "No pude completar la consulta en vivo.",
	},
	missingQuoteParams: {
		en: "Missing from, to, start, end",
		es: "Faltan from, to, start, end",
	},
	resortNotFound: {
		en: "Resort not found",
		es: "Estación no encontrada",
	},
	storageMissing: {
		en: "Trip dossier storage is not configured",
		es: "Almacenamiento de dossiers no configurado",
	},
	missingTrips: {
		en: "Trip options are missing",
		es: "Faltan opciones de viaje",
	},
	dossierCreateFailed: {
		en: "Could not create the dossier. Please try again.",
		es: "No se pudo crear el dossier. Inténtalo de nuevo.",
	},
	kvUnavailable: {
		en: "Trip storage is unavailable",
		es: "KV no disponible",
	},
	dossierMissing: {
		en: "Dossier not found or expired",
		es: "Dossier no encontrado o caducado",
	},
	voteRequired: {
		en: "Enter your name and your vote",
		es: "Indica tu nombre y tu voto",
	},
} as const;

export type ApiErrorKey = keyof typeof ERRORS;

export function apiError(lang: Lang, key: ApiErrorKey): string {
	return ERRORS[key][lang];
}

export function looksSpanish(text: string): boolean {
	return /[áéíóúñ¿¡]|\b(estación|recomendada|vosotros|nosotros|también|después|días|qué|cómo)\b/i.test(
		text,
	);
}
