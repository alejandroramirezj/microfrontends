export type TripPriority =
	| "balanced"
	| "budget"
	| "short-transfer"
	| "apres-ski"
	| "powder";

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
	approxTransferMin: number;
	apresSki: 1 | 2 | 3; // 3 = top party/après-ski
	budgetTier: 1 | 2 | 3; // 1 = budget-friendly, 3 = premium
	estHotelPerNightPerPersonEur: number;
	estFlightFromSpainEur: number;
	highlights: {
		es: string;
		en: string;
	};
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
		approxTransferMin: 185,
		apresSki: 3,
		budgetTier: 2,
		estHotelPerNightPerPersonEur: 78,
		estFlightFromSpainEur: 135,
		highlights: {
			es: "Estación más alta de Europa, nieve asegurada y La Folie Douce.",
			en: "Europe's highest resort, reliable snow and iconic La Folie Douce.",
		},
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
		approxTransferMin: 75,
		apresSki: 3,
		budgetTier: 2,
		estHotelPerNightPerPersonEur: 72,
		estFlightFromSpainEur: 130,
		highlights: {
			es: "Transfer muy corto desde Ginebra y muchísimo ambiente en el pueblo.",
			en: "Short transfer from Geneva and vibrant alpine town nightlife.",
		},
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
		approxTransferMin: 80,
		apresSki: 2,
		budgetTier: 1,
		estHotelPerNightPerPersonEur: 62,
		estFlightFromSpainEur: 130,
		highlights: {
			es: "A poco más de 1h de Ginebra, muy cómoda para escapadas de 3–4 días.",
			en: "Just over 1h from Geneva, ideal for quick 3–4 day group trips.",
		},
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
		approxTransferMin: 105,
		apresSki: 3,
		budgetTier: 2,
		estHotelPerNightPerPersonEur: 70,
		estFlightFromSpainEur: 130,
		highlights: {
			es: "100% peatonal a pie de pista con Folie Douce y buen acceso desde GVA.",
			en: "Car-free ski-in/ski-out village with lively après-ski near Geneva.",
		},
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
		approxTransferMin: 190,
		apresSki: 3,
		budgetTier: 2,
		estHotelPerNightPerPersonEur: 74,
		estFlightFromSpainEur: 135,
		highlights: {
			es: "Glaciar, mucha nieve tardía en marzo/abril y ambientazo joven.",
			en: "Glacier snow reliability in March/April and energetic group vibe.",
		},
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
		approxTransferMin: 145,
		apresSki: 3,
		budgetTier: 1,
		estHotelPerNightPerPersonEur: 58,
		estFlightFromSpainEur: 120,
		highlights: {
			es: "De las mejores en calidad-precio, glaciar alto y mucha fiesta.",
			en: "Top value-for-money glacier resort with famous group nightlife.",
		},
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
		approxTransferMin: 80,
		apresSki: 3,
		budgetTier: 3,
		estHotelPerNightPerPersonEur: 92,
		estFlightFromSpainEur: 165,
		highlights: {
			es: "Capital del après-ski alpino (MooserWirt) y transfer rápido desde Innsbruck.",
			en: "Alpine après-ski capital (MooserWirt) with a quick Innsbruck transfer.",
		},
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
		approxTransferMin: 70,
		apresSki: 3,
		budgetTier: 1,
		estHotelPerNightPerPersonEur: 64,
		estFlightFromSpainEur: 160,
		highlights: {
			es: "Solo ~1h desde Innsbruck, precios contenidos y gran après-ski.",
			en: "Around 1h from Innsbruck, fair prices and lively Austrian après-ski.",
		},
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
		approxTransferMin: 195,
		apresSki: 3,
		budgetTier: 1,
		estHotelPerNightPerPersonEur: 60,
		estFlightFromSpainEur: 95,
		highlights: {
			es: "Zona duty-free muy económica, vuelos baratos a Milán/Bérgamo y mucha fiesta.",
			en: "Duty-free Italian resort with cheap flights to Milan/Bergamo and lively bars.",
		},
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
	if (!origin) return { iata: "MAD", label: "Madrid" };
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
	return { iata: "MAD", label: origin.trim() };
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
	const candidates = pool.length >= 2 ? pool : RESORTS_CATALOG;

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
