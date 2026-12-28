export type ApiProvider =
	| "alps2alps_booking"
	| "alps2alps_rental"
	| "snow"
	| "firecrawl_skipass"
	| "flights"
	| "stays";

export type ApiStatus = "running" | "done" | "cached" | "error";

export interface ApiProgressEvent {
	provider: ApiProvider;
	status: ApiStatus;
	latencyMs?: number;
	message: string;
	resortId?: string;
}

export type ProgressFn = (event: ApiProgressEvent) => void | Promise<void>;

export function formatEur(amount: number, lang: "es" | "en" = "es"): string {
	const formatted = amount.toLocaleString(lang === "en" ? "en-GB" : "es-ES", {
		minimumFractionDigits: 2,
		maximumFractionDigits: 2,
	});
	return lang === "en" ? `€${formatted}` : `${formatted} €`;
}

export async function emitProgress(
	onProgress: ProgressFn | undefined,
	event: ApiProgressEvent,
): Promise<void> {
	if (!onProgress) return;
	await onProgress(event);
}
