export function formatEur(amount: number, lang: "es" | "en" = "es"): string {
	const formatted = amount.toLocaleString(lang === "en" ? "en-GB" : "es-ES", {
		minimumFractionDigits: 2,
		maximumFractionDigits: 2,
	});
	return lang === "en" ? `€${formatted}` : `${formatted} €`;
}

export function perPerson(total: number, pax: number): number {
	return Math.round((total / Math.max(1, pax)) * 100) / 100;
}
