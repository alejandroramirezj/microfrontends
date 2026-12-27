export type TripPriority =
	| "balanced"
	| "budget"
	| "short-transfer"
	| "apres-ski"
	| "powder";

export interface SeasonalEvent {
	name: string;
	months: number[]; // 1-12
	summary: { es: string; en: string };
}

export interface AlpineResort {
	id: string;
	name: string;
	country: { es: string; en: string };
	region: string;
	bookingQuery: string;
	rentalQuery: string;
	airportName: string;
	airportCode: string;
	airportBookingQuery: string;
	gsfSlug: string;
	lat: number;
	lon: number;
	elevationM: number;
	pisteKm: number;
	approxTransferMin: number;
	apresSki: 1 | 2 | 3;
	budgetTier: 1 | 2 | 3;
	estHotelPerNightPerPersonEur: number;
	estFlightFromSpainEur: number;
	photoUrl: string;
	apresSkiSpots: string[];
	seasonalEvents: SeasonalEvent[];
	pisteMapUrl: string;
	pistesVideoUrl: string;
	apresSkiVideoUrl: string;
	highlights: {
		es: string;
		en: string;
	};
	skiPassUrl?: string;
}

export const RESORTS_CATALOG: AlpineResort[] = [
	{
		id: "val-thorens",
		name: "Val Thorens",
		country: { es: "Francia", en: "France" },
		region: "Les 3 Vallées",
		bookingQuery: "Val Thorens",
		rentalQuery: "Val Thorens",
		airportName: "Geneva Airport",
		airportCode: "GVA",
		airportBookingQuery: "Geneva Airport",
		gsfSlug: "val-thorens",
		lat: 45.2979,
		lon: 6.5801,
		elevationM: 3230,
		pisteKm: 600,
		approxTransferMin: 185,
		apresSki: 3,
		budgetTier: 2,
		estHotelPerNightPerPersonEur: 78,
		estFlightFromSpainEur: 135,
		photoUrl:
			"https://images.unsplash.com/photo-1551524559-8af4e6624178?auto=format&fit=crop&w=1000&q=80",
		apresSkiSpots: ["La Folie Douce", "360 Bar", "Malaysia Club"],
		seasonalEvents: [
			{
				name: "La Folie Douce Live Sessions",
				months: [12, 1, 2, 3, 4],
				summary: {
					es: "DJ y fiesta diaria en pistas desde las 14:30 a 2.600 m.",
					en: "Daily slope-side DJ party from 2:30 PM at 2,600m.",
				},
			},
			{
				name: "Dutch Week & Spring Sessions",
				months: [4],
				summary: {
					es: "Fiestas en terrazas y conciertos al sol con nieve de alta cota.",
					en: "Sunny terrace parties and concerts on high-altitude spring snow.",
				},
			},
		],
		pisteMapUrl: "https://www.valthorens.com/en/ski-area/piste-map/",
		pistesVideoUrl:
			"https://www.youtube.com/results?search_query=Val+Thorens+ski+pistes+4K",
		apresSkiVideoUrl:
			"https://www.youtube.com/results?search_query=Val+Thorens+Folie+Douce+apres+ski",
		highlights: {
			es: "Estación más alta de Europa, nieve asegurada y La Folie Douce.",
			en: "Europe's highest resort, reliable snow and iconic La Folie Douce.",
		},
		skiPassUrl: "https://www.valthorens.com/en/ski-pass/",
	},
	{
		id: "chamonix",
		name: "Chamonix Mont-Blanc",
		country: { es: "Francia", en: "France" },
		region: "Haute-Savoie",
		bookingQuery: "Chamonix",
		rentalQuery: "Chamonix",
		airportName: "Geneva Airport",
		airportCode: "GVA",
		airportBookingQuery: "Geneva Airport",
		gsfSlug: "chamonix",
		lat: 45.9237,
		lon: 6.8694,
		elevationM: 3275,
		pisteKm: 170,
		approxTransferMin: 75,
		apresSki: 3,
		budgetTier: 2,
		estHotelPerNightPerPersonEur: 72,
		estFlightFromSpainEur: 130,
		photoUrl:
			"https://images.unsplash.com/photo-1605540436563-5bca919ae766?auto=format&fit=crop&w=1000&q=80",
		apresSkiSpots: ["Chambre Neuf", "La Folie Douce Hotels", "Moo Bar"],
		seasonalEvents: [
			{
				name: "Chamonix Unlimited Festival",
				months: [3, 4],
				summary: {
					es: "Festival de música electrónica en teleféricos y cimas del Mont-Blanc.",
					en: "Electronic music festival across Mont-Blanc peaks and cable cars.",
				},
			},
			{
				name: "Chambre Neuf Live Après-Ski",
				months: [12, 1, 2, 3],
				summary: {
					es: "Música en directo todas las tardes junto a la estación de tren.",
					en: "Daily live band après-ski right in the town center.",
				},
			},
		],
		pisteMapUrl: "https://en.chamonix.com/activities/winter/skiing",
		pistesVideoUrl:
			"https://www.youtube.com/results?search_query=Chamonix+Mont+Blanc+ski+pistes+4K",
		apresSkiVideoUrl:
			"https://www.youtube.com/results?search_query=Chamonix+Chambre+Neuf+apres+ski",
		highlights: {
			es: "Transfer muy corto desde Ginebra y muchísimo ambiente en el pueblo.",
			en: "Short transfer from Geneva and vibrant alpine town nightlife.",
		},
		skiPassUrl: "https://www.chamonix.com/activites/hiver/ski/forfaits-de-ski",
	},
	{
		id: "morzine",
		name: "Morzine",
		country: { es: "Francia", en: "France" },
		region: "Portes du Soleil",
		bookingQuery: "Morzine",
		rentalQuery: "Morzine",
		airportName: "Geneva Airport",
		airportCode: "GVA",
		airportBookingQuery: "Geneva Airport",
		gsfSlug: "morzine",
		lat: 46.1797,
		lon: 6.709,
		elevationM: 2466,
		pisteKm: 600,
		approxTransferMin: 80,
		apresSki: 2,
		budgetTier: 1,
		estHotelPerNightPerPersonEur: 62,
		estFlightFromSpainEur: 130,
		photoUrl:
			"https://images.unsplash.com/photo-1517299321609-52687d1bc55a?auto=format&fit=crop&w=1000&q=80",
		apresSkiSpots: ["Bar Robinson", "Dixie Bar", "Tremplin"],
		seasonalEvents: [
			{
				name: "Rock The Pistes Festival",
				months: [3],
				summary: {
					es: "Conciertos gratuitos en plena pista por todo Portes du Soleil.",
					en: "Free slope-side live concerts across Portes du Soleil.",
				},
			},
		],
		pisteMapUrl: "https://en.morzine-avoriaz.com/piste-map.html",
		pistesVideoUrl:
			"https://www.youtube.com/results?search_query=Morzine+Portes+du+Soleil+ski+4K",
		apresSkiVideoUrl:
			"https://www.youtube.com/results?search_query=Morzine+apres+ski+party",
		highlights: {
			es: "A poco más de 1h de Ginebra, muy cómoda para escapadas de 3–4 días.",
			en: "Just over 1h from Geneva, ideal for quick 3–4 day group trips.",
		},
		skiPassUrl: "https://www.morzine-avoriaz.com/en/ski-pass",
	},
	{
		id: "avoriaz",
		name: "Avoriaz",
		country: { es: "Francia", en: "France" },
		region: "Portes du Soleil",
		bookingQuery: "Avoriaz",
		rentalQuery: "Avoriaz",
		airportName: "Geneva Airport",
		airportCode: "GVA",
		airportBookingQuery: "Geneva Airport",
		gsfSlug: "avoriaz",
		lat: 46.1917,
		lon: 6.7745,
		elevationM: 2466,
		pisteKm: 600,
		approxTransferMin: 105,
		apresSki: 3,
		budgetTier: 2,
		estHotelPerNightPerPersonEur: 70,
		estFlightFromSpainEur: 130,
		photoUrl:
			"https://images.unsplash.com/photo-1548777123-e216912df7d8?auto=format&fit=crop&w=1000&q=80",
		apresSkiSpots: ["La Folie Douce Avoriaz", "Le Yak", "The Place"],
		seasonalEvents: [
			{
				name: "Snowboxx & Rock The Pistes",
				months: [3],
				summary: {
					es: "Semanas top de festivales en pistas, DJs y après-ski masivo en marzo.",
					en: "Peak March music festivals, slope-side DJs and massive après-ski.",
				},
			},
			{
				name: "La Folie Douce Avoriaz",
				months: [12, 1, 2, 4],
				summary: {
					es: "Pueblo 100% peatonal a pie de pista con fiesta cada tarde.",
					en: "Car-free ski-in/ski-out village with daily afternoon parties.",
				},
			},
		],
		pisteMapUrl: "https://www.avoriaz.com/en/skiing/piste-map/",
		pistesVideoUrl:
			"https://www.youtube.com/results?search_query=Avoriaz+ski+resort+pistes+4K",
		apresSkiVideoUrl:
			"https://www.youtube.com/results?search_query=Avoriaz+Folie+Douce+Snowboxx",
		highlights: {
			es: "100% peatonal a pie de pista con Folie Douce y buen acceso desde GVA.",
			en: "Car-free ski-in/ski-out village with lively après-ski near Geneva.",
		},
		skiPassUrl: "https://www.avoriaz.com/en/ski-pass/",
	},
	{
		id: "tignes",
		name: "Tignes",
		country: { es: "Francia", en: "France" },
		region: "Tignes - Val d'Isère",
		bookingQuery: "Tignes",
		rentalQuery: "Tignes",
		airportName: "Geneva Airport",
		airportCode: "GVA",
		airportBookingQuery: "Geneva Airport",
		gsfSlug: "tignes",
		lat: 45.4683,
		lon: 6.9056,
		elevationM: 3456,
		pisteKm: 300,
		approxTransferMin: 190,
		apresSki: 3,
		budgetTier: 2,
		estHotelPerNightPerPersonEur: 74,
		estFlightFromSpainEur: 135,
		photoUrl:
			"https://images.unsplash.com/photo-1483921020237-2ff51e8e4b22?auto=format&fit=crop&w=1000&q=80",
		apresSkiSpots: ["Cocorico", "La Folie Douce Val d'Isère", "Loop Bar"],
		seasonalEvents: [
			{
				name: "Mountain Shaker & Spring Break",
				months: [3, 4],
				summary: {
					es: "Freestyle, conciertos gratis al aire libre y glaciar abierto.",
					en: "Freestyle comps, free open-air concerts and glacier skiing.",
				},
			},
		],
		pisteMapUrl: "https://en.tignes.net/skiing/piste-map",
		pistesVideoUrl:
			"https://www.youtube.com/results?search_query=Tignes+Val+d+Isere+ski+4K",
		apresSkiVideoUrl:
			"https://www.youtube.com/results?search_query=Tignes+Cocorico+apres+ski",
		highlights: {
			es: "Glaciar, mucha nieve tardía en marzo/abril y ambientazo joven.",
			en: "Glacier snow reliability in March/April and energetic group vibe.",
		},
		skiPassUrl: "https://www.tignes.net/en/ski-pass",
	},
	{
		id: "les-deux-alpes",
		name: "Les Deux Alpes",
		country: { es: "Francia", en: "France" },
		region: "Isère",
		bookingQuery: "Les Deux Alpes",
		rentalQuery: "Les Deux Alpes",
		airportName: "Lyon Airport",
		airportCode: "LYS",
		airportBookingQuery: "Lyon Airport",
		gsfSlug: "les-deux-alpes",
		lat: 45.01,
		lon: 6.1225,
		elevationM: 3568,
		pisteKm: 200,
		approxTransferMin: 145,
		apresSki: 3,
		budgetTier: 1,
		estHotelPerNightPerPersonEur: 58,
		estFlightFromSpainEur: 120,
		photoUrl:
			"https://images.unsplash.com/photo-1491002052546-bf38f186af56?auto=format&fit=crop&w=1000&q=80",
		apresSkiSpots: ["Pano Bar", "Umbrella Bar", "Smithy's Tavern"],
		seasonalEvents: [
			{
				name: "Rise Festival",
				months: [12],
				summary: {
					es: "Uno de los mayores festivales de esquí y música de Europa.",
					en: "One of Europe's biggest ski and music festivals.",
				},
			},
			{
				name: "Pano Bar 2.600m Après-Ski",
				months: [1, 2, 3, 4],
				summary: {
					es: "Fiesta en altura en pistas y bajada directa al pueblo.",
					en: "High-altitude slope party right above the main resort.",
				},
			},
		],
		pisteMapUrl: "https://www.les2alpes.com/winter/ski-area/piste-map/",
		pistesVideoUrl:
			"https://www.youtube.com/results?search_query=Les+Deux+Alpes+ski+pistes+4K",
		apresSkiVideoUrl:
			"https://www.youtube.com/results?search_query=Les+Deux+Alpes+Pano+Bar+apres+ski",
		highlights: {
			es: "De las mejores en calidad-precio, glaciar alto y mucha fiesta.",
			en: "Top value-for-money glacier resort with famous group nightlife.",
		},
		skiPassUrl: "https://www.les2alpes.com/en/ski-pass/",
	},
	{
		id: "st-anton",
		name: "St. Anton am Arlberg",
		country: { es: "Austria", en: "Austria" },
		region: "Tirol",
		bookingQuery: "St Anton",
		rentalQuery: "St. Anton",
		airportName: "Innsbruck Airport",
		airportCode: "INN",
		airportBookingQuery: "Innsbruck Airport",
		gsfSlug: "st-anton",
		lat: 47.1296,
		lon: 10.2682,
		elevationM: 2811,
		pisteKm: 305,
		approxTransferMin: 80,
		apresSki: 3,
		budgetTier: 3,
		estHotelPerNightPerPersonEur: 92,
		estFlightFromSpainEur: 165,
		photoUrl:
			"https://images.unsplash.com/photo-1516912481808-3406841bd33c?auto=format&fit=crop&w=1000&q=80",
		apresSkiSpots: ["MooserWirt", "Krazy Kanguruh", "Basecamp"],
		seasonalEvents: [
			{
				name: "MooserWirt & Krazy Kanguruh Daily",
				months: [12, 1, 2, 3, 4],
				summary: {
					es: "El après-ski más famoso de Austria todos los días desde las 15:30.",
					en: "Austria's most legendary slope-side après-ski every day from 3:30 PM.",
				},
			},
		],
		pisteMapUrl: "https://www.stantonamarlberg.com/en/winter/skiing/piste-map",
		pistesVideoUrl:
			"https://www.youtube.com/results?search_query=St+Anton+am+Arlberg+ski+4K",
		apresSkiVideoUrl:
			"https://www.youtube.com/results?search_query=St+Anton+MooserWirt+apres+ski",
		highlights: {
			es: "Capital del après-ski alpino (MooserWirt) y transfer rápido desde Innsbruck.",
			en: "Alpine après-ski capital (MooserWirt) with a quick Innsbruck transfer.",
		},
		skiPassUrl: "https://www.stantonamarlberg.com/en/winter/ski-pass",
	},
	{
		id: "mayrhofen",
		name: "Mayrhofen",
		country: { es: "Austria", en: "Austria" },
		region: "Zillertal",
		bookingQuery: "Mayrhofen",
		rentalQuery: "Mayrhofen",
		airportName: "Innsbruck Airport",
		airportCode: "INN",
		airportBookingQuery: "Innsbruck Airport",
		gsfSlug: "mayrhofen",
		lat: 47.167,
		lon: 11.863,
		elevationM: 2500,
		pisteKm: 142,
		approxTransferMin: 70,
		apresSki: 3,
		budgetTier: 1,
		estHotelPerNightPerPersonEur: 64,
		estFlightFromSpainEur: 160,
		photoUrl:
			"https://images.unsplash.com/photo-1454496522488-7a8e488e8606?auto=format&fit=crop&w=1000&q=80",
		apresSkiSpots: ["Brück'n Stadl", "Ice Bar", "Pilzbar"],
		seasonalEvents: [
			{
				name: "Snowbombing Festival",
				months: [4],
				summary: {
					es: "Festival mítico en iglús, bosques y pistas en abril.",
					en: "Iconic April festival in igloos, forest stages and pistes.",
				},
			},
		],
		pisteMapUrl: "https://www.mayrhofen.at/en/stories/piste-map",
		pistesVideoUrl:
			"https://www.youtube.com/results?search_query=Mayrhofen+Zillertal+ski+4K",
		apresSkiVideoUrl:
			"https://www.youtube.com/results?search_query=Mayrhofen+apres+ski+Snowbombing",
		highlights: {
			es: "Solo ~1h desde Innsbruck, precios contenidos y gran après-ski.",
			en: "Around 1h from Innsbruck, fair prices and lively Austrian après-ski.",
		},
		skiPassUrl: "https://www.mayrhofen.at/en/winter/ski-pass",
	},
	{
		id: "livigno",
		name: "Livigno",
		country: { es: "Italia", en: "Italy" },
		region: "Lombardía",
		bookingQuery: "Livigno",
		rentalQuery: "Livigno",
		airportName: "Milan Bergamo Airport",
		airportCode: "BGY",
		airportBookingQuery: "Bergamo Airport",
		gsfSlug: "livigno",
		lat: 46.5386,
		lon: 10.1357,
		elevationM: 2798,
		pisteKm: 115,
		approxTransferMin: 195,
		apresSki: 3,
		budgetTier: 1,
		estHotelPerNightPerPersonEur: 60,
		estFlightFromSpainEur: 95,
		photoUrl:
			"https://images.unsplash.com/photo-1551698618-1dfe5d97d256?auto=format&fit=crop&w=1000&q=80",
		apresSkiSpots: ["Stalet Après-Ski", "Alegra", "Miky's Disco Club"],
		seasonalEvents: [
			{
				name: "Snowland Music Festival",
				months: [4],
				summary: {
					es: "Festival electrónico de fin de temporada en el valle duty-free.",
					en: "End-of-season electronic festival in the duty-free valley.",
				},
			},
		],
		pisteMapUrl: "https://www.livigno.eu/en/ski-map",
		pistesVideoUrl:
			"https://www.youtube.com/results?search_query=Livigno+ski+resort+pistes+4K",
		apresSkiVideoUrl:
			"https://www.youtube.com/results?search_query=Livigno+Stalet+apres+ski",
		highlights: {
			es: "Zona duty-free muy económica, vuelos baratos a Milán/Bérgamo y mucha fiesta.",
			en: "Duty-free Italian resort with cheap flights to Milan/Bergamo and lively bars.",
		},
		skiPassUrl: "https://www.livigno.eu/en/ski-pass",
	},
];

export const ORIGIN_IATA_MAP: Record<string, { iata: string; label: string }> = {
	madrid: { iata: "MAD", label: "Madrid" },
	barcelona: { iata: "BCN", label: "Barcelona" },
	malaga: { iata: "AGP", label: "Málaga" },
	valencia: { iata: "VLC", label: "Valencia" },
	bilbao: { iata: "BIO", label: "Bilbao" },
	sevilla: { iata: "SVQ", label: "Sevilla" },
	alicante: { iata: "ALC", label: "Alicante" },
	palma: { iata: "PMI", label: "Palma" },
	lisboa: { iata: "LIS", label: "Lisboa" },
	london: { iata: "LON", label: "London" },
	londres: { iata: "LON", label: "Londres" },
	paris: { iata: "PAR", label: "París" },
	dublin: { iata: "DUB", label: "Dublín" },
};

export function resolveOriginIata(origin?: string): {
	iata: string;
	label: string;
} {
	if (!origin?.trim()) return { iata: "", label: "" };
	const norm = origin
		.toLowerCase()
		.normalize("NFD")
		.replace(/[\u0300-\u036f]/g, "")
		.trim();
	for (const [key, val] of Object.entries(ORIGIN_IATA_MAP)) {
		if (norm.includes(key)) return val;
	}
	if (/^[a-z]{3}$/.test(norm)) {
		return { iata: norm.toUpperCase(), label: norm.toUpperCase() };
	}
	return { iata: "", label: origin.trim() };
}

export interface ArrivalAirport {
	iata: string;
	name: string;
	bookingQuery: string;
	aliases: string[];
}

export const ARRIVAL_AIRPORTS: ArrivalAirport[] = [
	{
		iata: "GVA",
		name: "Geneva Airport",
		bookingQuery: "Geneva Airport",
		aliases: ["gva", "geneva", "ginebra", "geneve", "genève"],
	},
	{
		iata: "GNB",
		name: "Grenoble Airport",
		bookingQuery: "Grenoble Airport",
		aliases: ["gnb", "grenoble"],
	},
	{
		iata: "LYS",
		name: "Lyon St Exupery Airport",
		bookingQuery: "Lyon",
		aliases: ["lys", "lyon", "saint exupery", "st exupery"],
	},
	{
		iata: "INN",
		name: "Innsbruck Airport",
		bookingQuery: "Innsbruck Airport",
		aliases: ["inn", "innsbruck"],
	},
	{
		iata: "SZG",
		name: "Salzburg Airport",
		bookingQuery: "Salzburg Airport",
		aliases: ["szg", "salzburg", "salzburgo"],
	},
	{
		iata: "BGY",
		name: "Bergamo airport (Milan Orio)",
		bookingQuery: "Bergamo",
		aliases: ["bgy", "bergamo", "orio", "orio al serio"],
	},
	{
		iata: "MXP",
		name: "Milano Malpensa Airport",
		bookingQuery: "Malpensa",
		aliases: ["mxp", "malpensa", "milan malpensa", "milano malpensa"],
	},
	{
		iata: "ZRH",
		name: "Zurich Airport",
		bookingQuery: "Zurich Airport",
		aliases: ["zrh", "zurich", "zurich airport"],
	},
	{
		iata: "TRN",
		name: "Turin Airport",
		bookingQuery: "Turin Airport",
		aliases: ["trn", "turin", "torino"],
	},
	{
		iata: "CMF",
		name: "Chambery Airport",
		bookingQuery: "Chambery Airport",
		aliases: ["cmf", "chambery", "chambery airport"],
	},
];

export const AIRPORT_RESORT_HINTS: Record<string, string[]> = {
	GVA: [
		"Chamonix",
		"Morzine",
		"Avoriaz",
		"Verbier",
		"Megeve",
		"Flaine",
		"Val Thorens",
		"Tignes",
	],
	GNB: ["Alpe d'Huez", "Les Deux Alpes", "Chamrousse", "Les 2 Alpes"],
	LYS: ["Les Deux Alpes", "Alpe d'Huez", "Tignes", "Val Thorens", "Courchevel"],
	INN: ["St Anton", "Mayrhofen", "Ischgl", "Solden", "Sölden"],
	SZG: ["Zell am See", "Saalbach", "Schladming", "Kaprun"],
	BGY: ["Livigno", "Bormio", "Cervinia", "Courmayeur"],
	MXP: ["Cervinia", "Courmayeur", "Livigno", "Champoluc"],
	ZRH: ["Davos", "St Moritz", "Laax", "Arosa"],
	TRN: ["Sestriere", "Sauze d'Oulx", "Bardonecchia", "Via Lattea"],
	CMF: ["Val Thorens", "Meribel", "Courchevel", "Les Menuires"],
};

function normalizeText(input: string): string {
	return input
		.toLowerCase()
		.normalize("NFD")
		.replace(/[\u0300-\u036f]/g, "")
		.trim();
}

export function resolveArrivalAirport(
	input?: string,
): ArrivalAirport | null {
	if (!input?.trim()) return null;
	const norm = normalizeText(input);
	for (const airport of ARRIVAL_AIRPORTS) {
		if (airport.iata.toLowerCase() === norm) return airport;
		if (airport.aliases.some((alias) => norm === alias || norm.includes(alias))) {
			return airport;
		}
	}
	if (/^[a-z]{3}$/.test(norm)) {
		return {
			iata: norm.toUpperCase(),
			name: `${norm.toUpperCase()} Airport`,
			bookingQuery: `${norm.toUpperCase()} Airport`,
			aliases: [norm],
		};
	}
	return {
		iata: "",
		name: input.trim(),
		bookingQuery: input.trim(),
		aliases: [norm],
	};
}

export function extractArrivalAirportFromQuery(
	query: string,
): ArrivalAirport | null {
	const norm = normalizeText(query);
	const ranked = ARRIVAL_AIRPORTS.flatMap((airport) =>
		airport.aliases.map((alias) => ({ airport, alias })),
	).slice().sort((a, b) => b.alias.length - a.alias.length);
	for (const { airport, alias } of ranked) {
		const re = new RegExp(`(?:^|[^a-z0-9])${alias.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?:$|[^a-z0-9])`);
		if (re.test(norm)) return airport;
	}
	return null;
}

export function extractDepartureCityFromQuery(query: string): string | null {
	const norm = normalizeText(query);
	for (const [key, val] of Object.entries(ORIGIN_IATA_MAP)) {
		const re = new RegExp(`(?:^|[^a-z0-9])${key}(?:$|[^a-z0-9])`);
		if (re.test(norm)) return val.label;
	}
	return null;
}

export function findCatalogResort(query: string): AlpineResort | null {
	const norm = normalizeText(query);
	return (
		RESORTS_CATALOG.find((r) => {
			const names = [r.id, r.name, r.bookingQuery, r.rentalQuery].map(normalizeText);
			return names.some((n) => n === norm || norm.includes(n) || n.includes(norm));
		}) ?? null
	);
}

export function extractNamedResortsFromQuery(query: string): string[] {
	const norm = normalizeText(query);
	const found: string[] = [];
	const extras = [
		"verbier",
		"zermatt",
		"val thorens",
		"megeve",
		"megève",
		"flaine",
		"courchevel",
		"meribel",
		"alpe d'huez",
		"alpe dhuez",
		"ischgl",
		"solden",
		"soelden",
		"davos",
		"st moritz",
		"cervinia",
		"courmayeur",
		"bormio",
		"sestriere",
	];
	for (const resort of RESORTS_CATALOG) {
		const names = [resort.name, resort.bookingQuery, resort.id.replace(/-/g, " ")];
		if (names.some((n) => norm.includes(normalizeText(n)))) {
			found.push(resort.name);
		}
	}
	for (const extra of extras) {
		if (norm.includes(normalizeText(extra)) && !found.some((f) => normalizeText(f).includes(normalizeText(extra)))) {
			found.push(extra.replace(/\b\w/g, (c) => c.toUpperCase()));
		}
	}
	return found;
}

export function slugifyResortId(name: string): string {
	return normalizeText(name)
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/^-|-$/g, "")
		.slice(0, 40);
}

export function makeLiveResort(params: {
	name: string;
	country?: string;
	lat?: number;
	lon?: number;
	airport: ArrivalAirport;
}): AlpineResort {
	const catalog = findCatalogResort(params.name);
	if (catalog) {
		return {
			...catalog,
			airportName: params.airport.name,
			airportCode: params.airport.iata || catalog.airportCode,
			airportBookingQuery: params.airport.bookingQuery,
		};
	}
	const country = params.country || "";
	return {
		id: slugifyResortId(params.name) || "resort",
		name: params.name,
		country: {
			es: country || "Alpes",
			en: country || "Alps",
		},
		region: country || "Alps",
		bookingQuery: params.name,
		rentalQuery: params.name,
		airportName: params.airport.name,
		airportCode: params.airport.iata || "GVA",
		airportBookingQuery: params.airport.bookingQuery,
		gsfSlug: slugifyResortId(params.name),
		lat: params.lat ?? 45.9,
		lon: params.lon ?? 6.87,
		elevationM: 2000,
		pisteKm: 0,
		approxTransferMin: 120,
		apresSki: 2,
		budgetTier: 2,
		estHotelPerNightPerPersonEur: 75,
		estFlightFromSpainEur: 140,
		photoUrl:
			"https://images.unsplash.com/photo-1551524559-8af4e6624178?auto=format&fit=crop&w=1000&q=80",
		apresSkiSpots: [],
		seasonalEvents: [],
		pisteMapUrl: `https://www.google.com/search?q=${encodeURIComponent(`${params.name} piste map`)}`,
		pistesVideoUrl: `https://www.youtube.com/results?search_query=${encodeURIComponent(`${params.name} ski pistes`)}`,
		apresSkiVideoUrl: `https://www.youtube.com/results?search_query=${encodeURIComponent(`${params.name} apres ski`)}`,
		highlights: {
			es: `Estación consultada en vivo en Alps2Alps desde ${params.airport.iata || params.airport.name}.`,
			en: `Resort looked up live on Alps2Alps from ${params.airport.iata || params.airport.name}.`,
		},
	};
}

export function resortsForArrivalAirport(
	airport: ArrivalAirport,
	priority: TripPriority,
): AlpineResort[] {
	const catalogMatches = RESORTS_CATALOG.filter(
		(r) => r.airportCode === airport.iata,
	).map((r) => ({
		...r,
		airportName: airport.name,
		airportCode: airport.iata,
		airportBookingQuery: airport.bookingQuery,
	}));
	const hints = AIRPORT_RESORT_HINTS[airport.iata] ?? [];
	const extras = hints
		.map((name) => findCatalogResort(name))
		.filter((r): r is AlpineResort => Boolean(r))
		.map((r) => ({
			...r,
			airportName: airport.name,
			airportCode: airport.iata || r.airportCode,
			airportBookingQuery: airport.bookingQuery,
		}));
	const merged: AlpineResort[] = [];
	for (const resort of [...catalogMatches, ...extras]) {
		if (!merged.some((r) => r.id === resort.id)) merged.push(resort);
	}
	if (merged.length >= 3) {
		return pickFallbackResortsFrom(merged, priority).slice(0, 4);
	}
	return merged;
}

function pickFallbackResortsFrom(
	pool: AlpineResort[],
	priority: TripPriority,
): AlpineResort[] {
	const scored = pool.map((r) => {
		let score = 0;
		if (priority === "short-transfer") score += (240 - r.approxTransferMin) * 2;
		else if (priority === "budget") {
			score += (4 - r.budgetTier) * 40 - r.estHotelPerNightPerPersonEur;
		} else if (priority === "apres-ski") score += r.apresSki * 50;
		else if (priority === "powder") score += r.elevationM / 20;
		else {
			score +=
				r.apresSki * 18 +
				(220 - r.approxTransferMin) * 0.4 +
				(4 - r.budgetTier) * 15;
		}
		return { r, score };
	});
	return scored.slice().sort((a, b) => b.score - a.score).map((x) => x.r);
}

export function buildGoogleFlightsUrl(
	originIata: string,
	destIata: string,
	startDate: string,
	endDate: string,
): string {
	const q = `Flights from ${originIata} to ${destIata} on ${startDate} through ${endDate}`;
	return `https://www.google.com/travel/flights?q=${encodeURIComponent(q)}&curr=EUR`;
}

export function buildGoogleHotelsUrl(
	resortName: string,
	startDate: string,
	endDate: string,
	adults: number,
): string {
	const q = `Hotels in ${resortName}`;
	return `https://www.google.com/travel/hotels?q=${encodeURIComponent(q)}&checkin=${encodeURIComponent(startDate)}&checkout=${encodeURIComponent(endDate)}&adults=${adults}&curr=EUR`;
}

export function pickFallbackResorts(
	priority: TripPriority,
	excludeIds: string[] = [],
): AlpineResort[] {
	const excluded = new Set(excludeIds);
	const pool = RESORTS_CATALOG.filter((r) => !excluded.has(r.id));
	const candidates = pool.length >= 3 ? pool : RESORTS_CATALOG;

	const scored = candidates.map((r) => {
		let score = 0;
		if (priority === "short-transfer") {
			score += (240 - r.approxTransferMin) * 2;
		} else if (priority === "budget") {
			score += (4 - r.budgetTier) * 40 - r.estHotelPerNightPerPersonEur;
		} else if (priority === "apres-ski") {
			score += r.apresSki * 50 + (r.budgetTier === 2 ? 15 : 0);
		} else if (priority === "powder") {
			score += r.elevationM / 20;
		} else {
			score +=
				r.apresSki * 18 +
				(220 - r.approxTransferMin) * 0.4 +
				(4 - r.budgetTier) * 15;
		}
		return { r, score };
	});

	scored.sort((a, b) => b.score - a.score);
	return scored.slice(0, 3).map((x) => x.r);
}
