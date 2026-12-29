const COUNTRY_FLAGS: Record<string, string> = {
	austria: "🇦🇹",
	österreich: "🇦🇹",
	france: "🇫🇷",
	francia: "🇫🇷",
	switzerland: "🇨🇭",
	suiza: "🇨🇭",
	schweiz: "🇨🇭",
	suisse: "🇨🇭",
	italy: "🇮🇹",
	italia: "🇮🇹",
	germany: "🇩🇪",
	alemania: "🇩🇪",
	deutschland: "🇩🇪",
	andorra: "🇦🇩",
	slovenia: "🇸🇮",
	eslovenia: "🇸🇮",
	spain: "🇪🇸",
	españa: "🇪🇸",
};

export function countryFlag(country?: string | null): string {
	if (!country) return "🏔️";
	const key = country.trim().toLowerCase();
	return COUNTRY_FLAGS[key] || "🏔️";
}

export function formatCountryBadge(country?: string | null): string {
	const name = (country || "").trim();
	if (!name) return "";
	return `${countryFlag(name)} ${name}`;
}
