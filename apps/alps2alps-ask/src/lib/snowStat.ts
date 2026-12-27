export function freshSnowForecastStat(
	snow7dCm: number | null | undefined,
	lang: "es" | "en",
): string | null {
	if (snow7dCm == null || snow7dCm <= 0) return null;
	const cm = Math.round(snow7dCm);
	if (cm <= 0) return null;
	return lang === "en"
		? `${cm} cm fresh snow forecast this week`
		: `${cm} cm de nieve fresca previstos esta semana`;
}
