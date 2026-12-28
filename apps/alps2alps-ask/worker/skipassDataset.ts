export const ESCAPOR_SKIPASS_SOURCE_URL =
	"https://escapor.com/es/blog/precio-forfait-esqui-europa-por-estacion";

export interface EscaporSkiPassRate {
	pricePerDayEur: number;
	passName: string;
	aliases: string[];
}

function rate(
	pricePerDayEur: number,
	passName: string,
	aliases: string[],
): EscaporSkiPassRate {
	return { pricePerDayEur, passName, aliases };
}

/** Official 2026/27 adult day rates from Escapor (Nov 2026), 57 stations. */
export const ESCAPOR_2026_27_DAY_RATES: EscaporSkiPassRate[] = [
	rate(45, "Poiana Brașov day pass", ["poiana brasov", "poiana-brasov"]),
	rate(45, "Zakopane day pass", ["zakopane"]),
	rate(46, "Cauterets day pass", ["cauterets"]),
	rate(49.5, "Font-Romeu day pass", ["font romeu", "font-romeu"]),
	rate(50, "Kranjska Gora day pass", ["kranjska gora", "kranjska-gora"]),
	rate(50, "Rovaniemi day pass", ["rovaniemi"]),
	rate(52, "La Molina day pass", ["la molina", "la-molina"]),
	rate(54.7, "Saint-Lary day pass", ["saint lary", "saint-lary", "saint lary soulan"]),
	rate(55, "Innsbruck day pass", ["innsbruck"]),
	rate(56, "Masella day pass", ["masella"]),
	rate(56.5, "La Clusaz day pass", ["la clusaz", "la-clusaz"]),
	rate(56.6, "Borovets day pass", ["borovets"]),
	rate(59, "Avoriaz day pass", ["avoriaz"]),
	rate(59.5, "Astún-Candanchú day pass", ["astun", "candanchu", "astun candanchu"]),
	rate(60, "Levi day pass", ["levi"]),
	rate(62, "Sestriere day pass", ["sestriere", "vialattea"]),
	rate(63.7, "Formigal day pass", ["formigal", "formigal panticosa"]),
	rate(64, "Breuil-Cervinia day pass", [
		"cervinia",
		"breuil cervinia",
		"breuil-cervinia",
	]),
	rate(65, "Bormio day pass", ["bormio"]),
	rate(65, "Megève day pass", ["megeve", "megève"]),
	rate(68, "Alpe d'Huez day pass", ["alpe d'huez", "alpe dhuez", "alpe-dhuez", "alpe d huez"]),
	rate(68, "Les Deux Alpes day pass", [
		"les deux alpes",
		"les 2 alpes",
		"les-deux-alpes",
	]),
	rate(68, "Serre Chevalier day pass", ["serre chevalier", "serre-chevalier"]),
	rate(70, "Les Arcs day pass", ["les arcs", "les-arcs"]),
	rate(70, "Les Menuires day pass", ["les menuires", "les-menuires"]),
	rate(70, "Tignes day pass", ["tignes"]),
	rate(72, "Garmisch-Partenkirchen day pass", [
		"garmisch",
		"garmisch partenkirchen",
		"garmisch-partenkirchen",
	]),
	rate(72, "La Plagne day pass", ["la plagne", "la-plagne"]),
	rate(72, "Sierra Nevada day pass", ["sierra nevada", "sierra-nevada"]),
	rate(72, "Grandvalira day pass", ["soldeu", "grandvalira"]),
	rate(72.9, "Oberstdorf day pass", ["oberstdorf"]),
	rate(73.5, "Val Thorens day pass", ["val thorens", "val-thorens"]),
	rate(74, "Baqueira-Beret day pass", ["baqueira", "baqueira beret", "baqueira-beret"]),
	rate(74.5, "Livigno day pass", ["livigno"]),
	rate(75, "Åre day pass", ["are", "åre"]),
	rate(75, "Courmayeur day pass", ["courmayeur"]),
	rate(76.5, "Chamonix day pass", ["chamonix", "chamonix mont blanc", "chamonix-mont-blanc"]),
	rate(77, "Courchevel day pass", ["courchevel"]),
	rate(78, "Val d'Isère day pass", ["val d'isere", "val disere", "val-disere", "val d isere"]),
	rate(80, "Hemsedal day pass", ["hemsedal"]),
	rate(82, "Mayrhofen day pass", ["mayrhofen"]),
	rate(82, "Saalbach-Hinterglemm day pass", [
		"saalbach",
		"saalbach hinterglemm",
		"saalbach-hinterglemm",
	]),
	rate(82, "Zell am See day pass", ["zell am see", "zell-am-see"]),
	rate(83, "Ischgl day pass", ["ischgl"]),
	rate(83, "Jasná day pass", ["jasna", "jasná"]),
	rate(83, "Kitzbühel day pass", ["kitzbuhel", "kitzbühel", "kitzbuehel"]),
	rate(84.2, "Méribel day pass", ["meribel", "méribel"]),
	rate(85, "St. Anton day pass", [
		"st anton",
		"st. anton",
		"st anton am arlberg",
		"st-anton",
	]),
	rate(86.5, "Sölden day pass", ["solden", "sölden", "soelden"]),
	rate(89, "Cortina d'Ampezzo day pass", [
		"cortina",
		"cortina d'ampezzo",
		"cortina dampezzo",
	]),
	rate(89, "Madonna di Campiglio day pass", [
		"madonna di campiglio",
		"madonna-di-campiglio",
	]),
	rate(89, "Val Gardena day pass", ["val gardena", "val-gardena"]),
	rate(90, "Grindelwald day pass", ["grindelwald"]),
	rate(93, "Saas-Fee day pass", ["saas fee", "saas-fee"]),
	rate(93, "Verbier day pass", ["verbier"]),
	rate(94, "Davos day pass", ["davos"]),
	rate(102, "Crans-Montana day pass", ["crans montana", "crans-montana"]),
	// Morzine is not in the 57-station ranking; Escapor France median is €69/day.
	rate(69, "Morzine day pass", ["morzine"]),
];

export function normalizeSkiPassKey(input: string): string {
	return input
		.toLowerCase()
		.normalize("NFD")
		.replace(/[\u0300-\u036f]/g, "")
		.replace(/['’]/g, "")
		.replace(/[^a-z0-9]+/g, " ")
		.trim();
}

export function lookupEscaporDayRate(
	resortId: string,
	resortName: string,
): EscaporSkiPassRate | null {
	const keys = [resortId, resortName].map(normalizeSkiPassKey).filter(Boolean);
	const ranked = ESCAPOR_2026_27_DAY_RATES.flatMap((item) =>
		item.aliases.map((alias) => ({ item, alias: normalizeSkiPassKey(alias) })),
	).sort((a, b) => b.alias.length - a.alias.length);

	for (const key of keys) {
		const exact = ranked.find((row) => row.alias === key);
		if (exact) return exact.item;
	}
	for (const key of keys) {
		const partial = ranked.find(
			(row) =>
				row.alias.length >= 4 &&
				(key.includes(row.alias) || row.alias.includes(key)),
		);
		if (partial) return partial.item;
	}
	return null;
}
