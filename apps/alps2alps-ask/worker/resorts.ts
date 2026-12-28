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
	sourceUrl?: string;
	startDate?: string;
	endDate?: string;
	datesLabel?: { es: string; en: string };
}

export interface ResortMedia {
	pistesVideoId: string;
	apresSkiVideoId: string;
	webcamUrl: string;
	eventsUrl: string;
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
	pistesVideoId: string;
	apresSkiVideoId: string;
	webcamUrl: string;
	eventsUrl: string;
	highlights: {
		es: string;
		en: string;
	};
	skiPassUrl?: string;
}

export function youtubeWatchUrl(id: string): string {
	return `https://www.youtube.com/watch?v=${id}`;
}

export function youtubeEmbedUrl(id: string): string {
	return `https://www.youtube-nocookie.com/embed/${id}`;
}

export function extractYoutubeId(url?: string | null): string | null {
	if (!url) return null;
	const watch = url.match(/[?&]v=([a-zA-Z0-9_-]{11})/);
	if (watch) return watch[1];
	const embed = url.match(/\/embed\/([a-zA-Z0-9_-]{11})/);
	if (embed) return embed[1];
	const short = url.match(/youtu\.be\/([a-zA-Z0-9_-]{11})/);
	return short?.[1] ?? null;
}

function curatedResort(input: {
	id: string;
	name: string;
	countryEs: string;
	countryEn: string;
	region: string;
	bookingQuery?: string;
	rentalQuery?: string;
	airportName: string;
	airportCode: string;
	airportBookingQuery: string;
	lat: number;
	lon: number;
	elevationM: number;
	pisteKm: number;
	approxTransferMin: number;
	apresSki: 1 | 2 | 3;
	budgetTier: 1 | 2 | 3;
	photoUrl: string;
	apresSkiSpots: string[];
	highlights: { es: string; en: string };
	skiPassUrl?: string;
}): AlpineResort {
	return {
		id: input.id,
		name: input.name,
		country: { es: input.countryEs, en: input.countryEn },
		region: input.region,
		bookingQuery: input.bookingQuery || input.name,
		rentalQuery: input.rentalQuery || input.name,
		airportName: input.airportName,
		airportCode: input.airportCode,
		airportBookingQuery: input.airportBookingQuery,
		gsfSlug: input.id,
		lat: input.lat,
		lon: input.lon,
		elevationM: input.elevationM,
		pisteKm: input.pisteKm,
		approxTransferMin: input.approxTransferMin,
		apresSki: input.apresSki,
		budgetTier: input.budgetTier,
		estHotelPerNightPerPersonEur: 70,
		estFlightFromSpainEur: 140,
		photoUrl: input.photoUrl,
		apresSkiSpots: input.apresSkiSpots,
		seasonalEvents: [],
		pisteMapUrl: `https://www.google.com/search?q=${encodeURIComponent(`${input.name} piste map`)}`,
		pistesVideoUrl: "",
		apresSkiVideoUrl: "",
		pistesVideoId: "",
		apresSkiVideoId: "",
		webcamUrl: `https://www.google.com/search?q=${encodeURIComponent(`${input.name} official webcam`)}`,
		eventsUrl: `https://www.google.com/search?q=${encodeURIComponent(`${input.name} events`)}`,
		highlights: input.highlights,
		skiPassUrl: input.skiPassUrl,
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
				sourceUrl: "https://www.valthorens.com/equipement/la-folie-douce-val-thorens/",
				datesLabel: {
					es: "Todos los días de temporada desde las 14:30",
					en: "Daily in season from 2:30 PM",
				},
				months: [12, 1, 2, 3, 4],
				summary: {
					es: "DJ y fiesta diaria en pistas desde las 14:30 a 2.600 m.",
					en: "Daily slope-side DJ party from 2:30 PM at 2,600m.",
				},
			},
			{
				name: "Dutch Week & Spring Sessions",
				sourceUrl: "https://www.valthorens.com/en/events/",
				datesLabel: {
					es: "Semanas de terraza en abril",
					en: "April terrace weeks",
				},
				months: [4],
				summary: {
					es: "Fiestas en terrazas y conciertos al sol con nieve de alta cota.",
					en: "Sunny terrace parties and concerts on high-altitude spring snow.",
				},
			},
		],
		pisteMapUrl: "https://www.valthorens.com/en/ski-area/piste-map/",
		pistesVideoUrl:
			"https://www.youtube.com/watch?v=ZK4USy3-rJo",
		apresSkiVideoUrl:
			"https://www.youtube.com/watch?v=1NFu6EyzLW8",
		highlights: {
			es: "Estación más alta de Europa, nieve asegurada y La Folie Douce.",
			en: "Europe's highest resort, reliable snow and iconic La Folie Douce.",
		},
		skiPassUrl: "https://www.valthorens.com/en/ski-pass/",
		pistesVideoId: "ZK4USy3-rJo",
		apresSkiVideoId: "1NFu6EyzLW8",
		webcamUrl: "https://www.valthorens.com/en/webcams/",
		eventsUrl: "https://www.valthorens.com/en/events/",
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
				sourceUrl: "https://en.chamonix.com/events",
				datesLabel: {
					es: "Suele caer a finales de marzo / primeros de abril",
					en: "Usually late March / early April",
				},
				months: [3, 4],
				summary: {
					es: "Festival de música electrónica en teleféricos y cimas del Mont-Blanc.",
					en: "Electronic music festival across Mont-Blanc peaks and cable cars.",
				},
			},
			{
				name: "Chambre Neuf Live Après-Ski",
				sourceUrl: "https://www.chambreneuf.com/",
				datesLabel: {
					es: "Banda en directo casi todas las noches de invierno",
					en: "Live band most winter evenings",
				},
				months: [12, 1, 2, 3],
				summary: {
					es: "Música en directo todas las tardes junto a la estación de tren.",
					en: "Daily live band après-ski right in the town center.",
				},
			},
		],
		pisteMapUrl: "https://en.chamonix.com/activities/winter/skiing",
		pistesVideoUrl:
			"https://www.youtube.com/watch?v=vwKPzud1vHg",
		apresSkiVideoUrl:
			"https://www.youtube.com/watch?v=FTQ4FG2PL58",
		highlights: {
			es: "Transfer muy corto desde Ginebra y muchísimo ambiente en el pueblo.",
			en: "Short transfer from Geneva and vibrant alpine town nightlife.",
		},
		skiPassUrl: "https://www.chamonix.com/activites/hiver/ski/forfaits-de-ski",
		pistesVideoId: "vwKPzud1vHg",
		apresSkiVideoId: "FTQ4FG2PL58",
		webcamUrl: "https://en.chamonix.com/webcams",
		eventsUrl: "https://en.chamonix.com/events",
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
				sourceUrl: "https://www.rockthepistes.com/",
				datesLabel: {
					es: "Suele ser a mediados de marzo (2026: 15–21 mar). Confirmar 2027.",
					en: "Usually mid-March (2026 ran 15–21 Mar). Confirm 2027 dates.",
				},
				months: [3],
				summary: {
					es: "Conciertos gratuitos en plena pista por todo Portes du Soleil.",
					en: "Free slope-side live concerts across Portes du Soleil.",
				},
			},
		],
		pisteMapUrl: "https://en.morzine-avoriaz.com/piste-map.html",
		pistesVideoUrl:
			"https://www.youtube.com/watch?v=CY8k9Z_F4bU",
		apresSkiVideoUrl:
			"https://www.youtube.com/watch?v=CY8k9Z_F4bU",
		highlights: {
			es: "A poco más de 1h de Ginebra, muy cómoda para escapadas de 3–4 días.",
			en: "Just over 1h from Geneva, ideal for quick 3–4 day group trips.",
		},
		skiPassUrl: "https://www.morzine-avoriaz.com/en/ski-pass",
		pistesVideoId: "CY8k9Z_F4bU",
		apresSkiVideoId: "CY8k9Z_F4bU",
		webcamUrl: "https://en.morzine-avoriaz.com/your-stay/practice/webcams/",
		eventsUrl: "https://www.rockthepistes.com/",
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
				sourceUrl: "https://www.snowboxx.com/",
				datesLabel: {
					es: "Suele ser a mediados de marzo (Snowboxx 2026: 14–21 mar).",
					en: "Usually mid-March (Snowboxx 2026: 14–21 Mar).",
				},
				months: [3],
				summary: {
					es: "Semanas top de festivales en pistas, DJs y après-ski masivo en marzo.",
					en: "Peak March music festivals, slope-side DJs and massive après-ski.",
				},
			},
			{
				name: "La Folie Douce Avoriaz",
				sourceUrl: "https://www.avoriaz.com/en/",
				datesLabel: {
					es: "Fiesta de tarde todos los días de temporada",
					en: "Daily afternoon parties in season",
				},
				months: [12, 1, 2, 4],
				summary: {
					es: "Pueblo 100% peatonal a pie de pista con fiesta cada tarde.",
					en: "Car-free ski-in/ski-out village with daily afternoon parties.",
				},
			},
		],
		pisteMapUrl: "https://www.avoriaz.com/en/skiing/piste-map/",
		pistesVideoUrl:
			"https://www.youtube.com/watch?v=cOOMUPFftas",
		apresSkiVideoUrl:
			"https://www.youtube.com/watch?v=PDxveVtJ_JY",
		highlights: {
			es: "100% peatonal a pie de pista con Folie Douce y buen acceso desde GVA.",
			en: "Car-free ski-in/ski-out village with lively après-ski near Geneva.",
		},
		skiPassUrl: "https://www.avoriaz.com/en/ski-pass/",
		pistesVideoId: "cOOMUPFftas",
		apresSkiVideoId: "PDxveVtJ_JY",
		webcamUrl: "https://en.morzine-avoriaz.com/your-stay/practice/webcams/",
		eventsUrl: "https://www.snowboxx.com/",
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
				sourceUrl: "https://en.tignes.net/events",
				datesLabel: {
					es: "Semanas de primavera; ya hay teaser de Mountain Shaker 2027",
					en: "Spring weeks; Mountain Shaker 2027 teaser already out",
				},
				months: [3, 4],
				summary: {
					es: "Freestyle, conciertos gratis al aire libre y glaciar abierto.",
					en: "Freestyle comps, free open-air concerts and glacier skiing.",
				},
			},
		],
		pisteMapUrl: "https://en.tignes.net/skiing/piste-map",
		pistesVideoUrl:
			"https://www.youtube.com/watch?v=D5bpJ7SRF5Q",
		apresSkiVideoUrl:
			"https://www.youtube.com/watch?v=Xt7Wxc3jrOk",
		highlights: {
			es: "Glaciar, mucha nieve tardía en marzo/abril y ambientazo joven.",
			en: "Glacier snow reliability in March/April and energetic group vibe.",
		},
		skiPassUrl: "https://www.tignes.net/en/ski-pass",
		pistesVideoId: "D5bpJ7SRF5Q",
		apresSkiVideoId: "Xt7Wxc3jrOk",
		webcamUrl: "https://en.tignes.net/webcams",
		eventsUrl: "https://en.tignes.net/events",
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
				sourceUrl: "https://www.rise-festival.com/",
				datesLabel: {
					es: "Suele ser la primera quincena de diciembre (Rise 2026: 5–12 dic).",
					en: "Usually first half of December (Rise 2026: 5–12 Dec).",
				},
				months: [12],
				summary: {
					es: "Uno de los mayores festivales de esquí y música de Europa.",
					en: "One of Europe's biggest ski and music festivals.",
				},
			},
			{
				name: "Pano Bar 2.600m Après-Ski",
				sourceUrl: "https://www.les2alpes.com/",
				datesLabel: {
					es: "Fiesta en pista todos los días de invierno",
					en: "Daily slope party through the winter",
				},
				months: [1, 2, 3, 4],
				summary: {
					es: "Fiesta en altura en pistas y bajada directa al pueblo.",
					en: "High-altitude slope party right above the main resort.",
				},
			},
		],
		pisteMapUrl: "https://www.les2alpes.com/winter/ski-area/piste-map/",
		pistesVideoUrl:
			"https://www.youtube.com/watch?v=EkRWtDNEDx0",
		apresSkiVideoUrl:
			"https://www.youtube.com/watch?v=zY8or8Q0Bv8",
		highlights: {
			es: "De las mejores en calidad-precio, glaciar alto y mucha fiesta.",
			en: "Top value-for-money glacier resort with famous group nightlife.",
		},
		skiPassUrl: "https://www.les2alpes.com/en/ski-pass/",
		pistesVideoId: "EkRWtDNEDx0",
		apresSkiVideoId: "zY8or8Q0Bv8",
		webcamUrl: "https://www.les2alpes.com/hiver/live/webcams/",
		eventsUrl: "https://www.rise-festival.com/",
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
				sourceUrl: "https://www.mooserwirt.at/en/apres-ski-stanton/",
				datesLabel: {
					es: "Todos los días desde las 15:30 en temporada",
					en: "Daily from 3:30 PM in season",
				},
				months: [12, 1, 2, 3, 4],
				summary: {
					es: "El après-ski más famoso de Austria todos los días desde las 15:30.",
					en: "Austria's most legendary slope-side après-ski every day from 3:30 PM.",
				},
			},
		],
		pisteMapUrl: "https://www.stantonamarlberg.com/en/winter/skiing/piste-map",
		pistesVideoUrl:
			"https://www.youtube.com/watch?v=85zT812Qojo",
		apresSkiVideoUrl:
			"https://www.youtube.com/watch?v=Edqb3yP8nYE",
		highlights: {
			es: "Capital del après-ski alpino (MooserWirt) y transfer rápido desde Innsbruck.",
			en: "Alpine après-ski capital (MooserWirt) with a quick Innsbruck transfer.",
		},
		skiPassUrl: "https://www.stantonamarlberg.com/en/winter/ski-pass",
		pistesVideoId: "85zT812Qojo",
		apresSkiVideoId: "Edqb3yP8nYE",
		webcamUrl: "https://www.stantonamarlberg.com/en/webcams",
		eventsUrl: "https://www.stantonamarlberg.com/en/events",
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
				sourceUrl: "https://www.snowbombing.com/",
				datesLabel: {
					es: "Suele ser a primeros de abril (Snowbombing 2026: 6–11 abr).",
					en: "Usually early April (Snowbombing 2026: 6–11 Apr).",
				},
				months: [4],
				summary: {
					es: "Festival mítico en iglús, bosques y pistas en abril.",
					en: "Iconic April festival in igloos, forest stages and pistes.",
				},
			},
		],
		pisteMapUrl: "https://www.mayrhofen.at/en/stories/piste-map",
		pistesVideoUrl:
			"https://www.youtube.com/watch?v=xBMkXkP162w",
		apresSkiVideoUrl:
			"https://www.youtube.com/watch?v=18EUoCv-C70",
		highlights: {
			es: "Solo ~1h desde Innsbruck, precios contenidos y gran après-ski.",
			en: "Around 1h from Innsbruck, fair prices and lively Austrian après-ski.",
		},
		skiPassUrl: "https://www.mayrhofen.at/en/winter/ski-pass",
		pistesVideoId: "xBMkXkP162w",
		apresSkiVideoId: "18EUoCv-C70",
		webcamUrl: "https://www.mayrhofen.at/en/pages/livecams",
		eventsUrl: "https://www.snowbombing.com/",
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
				sourceUrl: "https://www.livigno.eu/en/events",
				datesLabel: {
					es: "Suele ser en las semanas de cierre de abril",
					en: "Usually April closing weeks",
				},
				months: [4],
				summary: {
					es: "Festival electrónico de fin de temporada en el valle duty-free.",
					en: "End-of-season electronic festival in the duty-free valley.",
				},
			},
		],
		pisteMapUrl: "https://www.livigno.eu/en/ski-map",
		pistesVideoUrl:
			"https://www.youtube.com/watch?v=vpPrFoQoYrk",
		apresSkiVideoUrl:
			"https://www.youtube.com/watch?v=vpPrFoQoYrk",
		highlights: {
			es: "Zona duty-free muy económica, vuelos baratos a Milán/Bérgamo y mucha fiesta.",
			en: "Duty-free Italian resort with cheap flights to Milan/Bergamo and lively bars.",
		},
		skiPassUrl: "https://www.livigno.eu/en/ski-pass",
		pistesVideoId: "vpPrFoQoYrk",
		apresSkiVideoId: "vpPrFoQoYrk",
		webcamUrl: "https://www.livigno.eu/en/webcam",
		eventsUrl: "https://www.livigno.eu/en/events",
	},
	curatedResort({
		id: "alpe-dhuez",
		name: "Alpe d'Huez",
		countryEs: "Francia",
		countryEn: "France",
		region: "Oisans",
		airportName: "Grenoble Airport",
		airportCode: "GNB",
		airportBookingQuery: "Grenoble Airport",
		lat: 45.0917,
		lon: 6.063,
		elevationM: 3330,
		pisteKm: 250,
		approxTransferMin: 110,
		apresSki: 2,
		budgetTier: 2,
		photoUrl:
			"https://images.unsplash.com/photo-1483921020237-2ff51e8e4b22?auto=format&fit=crop&w=1000&q=80",
		apresSkiSpots: ["Smithy's", "The Underground", "Vin"],
		highlights: {
			es: "Gran dominio soleado, bajada Sarenne y buen acceso desde Grenoble.",
			en: "Big sunny ski area, the Sarenne run and easy Grenoble access.",
		},
		skiPassUrl: "https://www.alpedhuez.com/en/winter/ski-pass/",
	}),
	curatedResort({
		id: "meribel",
		name: "Méribel",
		countryEs: "Francia",
		countryEn: "France",
		region: "Les 3 Vallées",
		bookingQuery: "Meribel",
		rentalQuery: "Méribel",
		airportName: "Chambery Airport",
		airportCode: "CMF",
		airportBookingQuery: "Chambery Airport",
		lat: 45.3969,
		lon: 6.565,
		elevationM: 2952,
		pisteKm: 600,
		approxTransferMin: 105,
		apresSki: 2,
		budgetTier: 2,
		photoUrl:
			"https://images.unsplash.com/photo-1551524559-8af4e6624178?auto=format&fit=crop&w=1000&q=80",
		apresSkiSpots: ["Rond Point", "Jack's", "Le Pub"],
		highlights: {
			es: "Corazón de Les 3 Vallées, muy equilibrada para grupos mixtos.",
			en: "Heart of Les 3 Vallées, balanced for mixed-ability groups.",
		},
		skiPassUrl: "https://www.meribel.net/en/ski-pass/",
	}),
	curatedResort({
		id: "courchevel",
		name: "Courchevel",
		countryEs: "Francia",
		countryEn: "France",
		region: "Les 3 Vallées",
		bookingQuery: "Courchevel",
		rentalQuery: "Courchevel",
		airportName: "Chambery Airport",
		airportCode: "CMF",
		airportBookingQuery: "Chambery Airport",
		lat: 45.415,
		lon: 6.634,
		elevationM: 2738,
		pisteKm: 600,
		approxTransferMin: 110,
		apresSki: 2,
		budgetTier: 3,
		photoUrl:
			"https://images.unsplash.com/photo-1517299321609-52687d1bc55a?auto=format&fit=crop&w=1000&q=80",
		apresSkiSpots: ["Le Tremplin", "La Mangeoire", "Courcheneige"],
		highlights: {
			es: "Estación premium de Les 3 Vallées, pistas cuidadas y ambiente alto.",
			en: "Premium Les 3 Vallées resort with polished pistes and upscale evenings.",
		},
		skiPassUrl: "https://www.courchevel.com/en/ski-pass.html",
	}),
	curatedResort({
		id: "la-plagne",
		name: "La Plagne",
		countryEs: "Francia",
		countryEn: "France",
		region: "Paradiski",
		bookingQuery: "La Plagne",
		rentalQuery: "La Plagne",
		airportName: "Chambery Airport",
		airportCode: "CMF",
		airportBookingQuery: "Chambery Airport",
		lat: 45.506,
		lon: 6.677,
		elevationM: 3250,
		pisteKm: 425,
		approxTransferMin: 130,
		apresSki: 2,
		budgetTier: 1,
		photoUrl:
			"https://images.unsplash.com/photo-1548777123-e216912df7d8?auto=format&fit=crop&w=1000&q=80",
		apresSkiSpots: ["Melting Pot", "Cafe Metro", "La Scierie"],
		highlights: {
			es: "Paradiski amplio y más asequible, glaciar y muchas pistas azules.",
			en: "Wide, better-value Paradiski area with glacier snow and lots of blues.",
		},
		skiPassUrl: "https://www.la-plagne.com/en/ski-pass",
	}),
	curatedResort({
		id: "les-arcs",
		name: "Les Arcs",
		countryEs: "Francia",
		countryEn: "France",
		region: "Paradiski",
		bookingQuery: "Les Arcs",
		rentalQuery: "Les Arcs",
		airportName: "Chambery Airport",
		airportCode: "CMF",
		airportBookingQuery: "Chambery Airport",
		lat: 45.572,
		lon: 6.806,
		elevationM: 3226,
		pisteKm: 425,
		approxTransferMin: 135,
		apresSki: 2,
		budgetTier: 2,
		photoUrl:
			"https://images.unsplash.com/photo-1605540436563-5bca919ae766?auto=format&fit=crop&w=1000&q=80",
		apresSkiSpots: ["Red Hot Saloon", "Bananas", "Mille 8"],
		highlights: {
			es: "Vistas a Mont Blanc, funicular desde Bourg y dominio Paradiski.",
			en: "Mont Blanc views, funicular from Bourg and the Paradiski ski area.",
		},
		skiPassUrl: "https://www.lesarcs.com/en/ski-pass.html",
	}),
	curatedResort({
		id: "zermatt",
		name: "Zermatt",
		countryEs: "Suiza",
		countryEn: "Switzerland",
		region: "Valais",
		bookingQuery: "Zermatt",
		rentalQuery: "Zermatt",
		airportName: "Geneva Airport",
		airportCode: "GVA",
		airportBookingQuery: "Geneva Airport",
		lat: 46.0207,
		lon: 7.7491,
		elevationM: 3883,
		pisteKm: 360,
		approxTransferMin: 230,
		apresSki: 2,
		budgetTier: 3,
		photoUrl:
			"https://images.unsplash.com/photo-1516912481808-3406841bd33c?auto=format&fit=crop&w=1000&q=80",
		apresSkiSpots: ["Hennu Stall", "Papperla Pub", "Broken Bar Disco"],
		highlights: {
			es: "Nieve de glaciar junto al Matterhorn, cota muy alta y pueblo sin coches.",
			en: "Glacier snow under the Matterhorn, very high altitude and a car-free village.",
		},
		skiPassUrl: "https://www.matterhornparadise.ch/en/book/tickets/ski-passes",
	}),
	curatedResort({
		id: "verbier",
		name: "Verbier",
		countryEs: "Suiza",
		countryEn: "Switzerland",
		region: "4 Vallées",
		bookingQuery: "Verbier",
		rentalQuery: "Verbier",
		airportName: "Geneva Airport",
		airportCode: "GVA",
		airportBookingQuery: "Geneva Airport",
		lat: 46.096,
		lon: 7.228,
		elevationM: 3330,
		pisteKm: 410,
		approxTransferMin: 140,
		apresSki: 3,
		budgetTier: 3,
		photoUrl:
			"https://images.unsplash.com/photo-1454496522488-7a8e488e8606?auto=format&fit=crop&w=1000&q=80",
		apresSkiSpots: ["Farinet", "Pub Mont Fort", "Le Rouge"],
		highlights: {
			es: "Freeride suizo, 4 Vallées y après-ski intenso cerca de Ginebra.",
			en: "Swiss freeride, the 4 Vallées and lively après-ski near Geneva.",
		},
		skiPassUrl: "https://www.verbier.ch/en/winter/ski/ski-pass/",
	}),
	curatedResort({
		id: "ischgl",
		name: "Ischgl",
		countryEs: "Austria",
		countryEn: "Austria",
		region: "Paznaun",
		bookingQuery: "Ischgl",
		rentalQuery: "Ischgl",
		airportName: "Innsbruck Airport",
		airportCode: "INN",
		airportBookingQuery: "Innsbruck Airport",
		lat: 47.012,
		lon: 10.292,
		elevationM: 2872,
		pisteKm: 239,
		approxTransferMin: 100,
		apresSki: 3,
		budgetTier: 3,
		photoUrl:
			"https://images.unsplash.com/photo-1551698618-1dfe5d97d256?auto=format&fit=crop&w=1000&q=80",
		apresSkiSpots: ["Kuhstall", "Trofana Alm", "Pacha Ischgl"],
		highlights: {
			es: "Fiesta alpina de primer nivel y nieve fiable en el Paznaun.",
			en: "Top-tier alpine nightlife and reliable Paznaun snow.",
		},
		skiPassUrl: "https://www.ischgl.com/en/Active/Winter/Ski-pass",
	}),
	curatedResort({
		id: "kitzbuhel",
		name: "Kitzbühel",
		countryEs: "Austria",
		countryEn: "Austria",
		region: "Tirol",
		bookingQuery: "Kitzbuhel",
		rentalQuery: "Kitzbühel",
		airportName: "Innsbruck Airport",
		airportCode: "INN",
		airportBookingQuery: "Innsbruck Airport",
		lat: 47.446,
		lon: 12.392,
		elevationM: 2000,
		pisteKm: 233,
		approxTransferMin: 90,
		apresSki: 3,
		budgetTier: 3,
		photoUrl:
			"https://images.unsplash.com/photo-1491002052546-bf38f186af56?auto=format&fit=crop&w=1000&q=80",
		apresSkiSpots: ["Londoner", "Take Five", "The Golden Egg"],
		highlights: {
			es: "Pueblo tirolés con ambiente, Hahnenkamm y transfer corto desde Innsbruck.",
			en: "Tyrolean town vibe, the Hahnenkamm and a short Innsbruck transfer.",
		},
		skiPassUrl: "https://www.kitzbuehel.com/en/winter/ski-pass",
	}),
	curatedResort({
		id: "cervinia",
		name: "Cervinia",
		countryEs: "Italia",
		countryEn: "Italy",
		region: "Valle d'Aosta",
		bookingQuery: "Cervinia",
		rentalQuery: "Cervinia",
		airportName: "Milano Malpensa Airport",
		airportCode: "MXP",
		airportBookingQuery: "Malpensa",
		lat: 45.9344,
		lon: 7.6301,
		elevationM: 3480,
		pisteKm: 350,
		approxTransferMin: 150,
		apresSki: 2,
		budgetTier: 2,
		photoUrl:
			"https://images.unsplash.com/photo-1483921020237-2ff51e8e4b22?auto=format&fit=crop&w=1000&q=80",
		apresSkiSpots: ["Chalet del Lago", "Cielo Alto", "Matterhorn Bar"],
		highlights: {
			es: "Nieve alta italo-suiza bajo el Cervino, dominio amplio y soleado.",
			en: "High Italian-Swiss snow under the Matterhorn, wide sunny slopes.",
		},
		skiPassUrl: "https://www.cervinia.it/en/ski-pass",
	}),
	curatedResort({
		id: "cortina",
		name: "Cortina d'Ampezzo",
		countryEs: "Italia",
		countryEn: "Italy",
		region: "Dolomitas",
		bookingQuery: "Cortina",
		rentalQuery: "Cortina d'Ampezzo",
		airportName: "Venice Airport",
		airportCode: "VCE",
		airportBookingQuery: "Venice Airport",
		lat: 46.538,
		lon: 12.135,
		elevationM: 2932,
		pisteKm: 120,
		approxTransferMin: 150,
		apresSki: 2,
		budgetTier: 3,
		photoUrl:
			"https://images.unsplash.com/photo-1517299321609-52687d1bc55a?auto=format&fit=crop&w=1000&q=80",
		apresSkiSpots: ["Vip Club", "Corto Maltese", "Il Meloncino"],
		highlights: {
			es: "Dolomitas icónicas, pueblo elegante y nieve de alta montaña.",
			en: "Iconic Dolomites, elegant town and high-mountain snow.",
		},
		skiPassUrl: "https://www.dolomitisuperski.com/en/experience/ski-pass",
	}),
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
	{
		iata: "MUC",
		name: "Munich Airport",
		bookingQuery: "Munich Airport",
		aliases: ["muc", "munich", "munchen", "múnich"],
	},
	{
		iata: "VCE",
		name: "Venice Airport",
		bookingQuery: "Venice Airport",
		aliases: ["vce", "venice", "venezia", "venecia"],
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

export function extractNamedResortsFromQuery(
	query: string,
	extraNames: string[] = [],
): string[] {
	const norm = ` ${normalizeText(query).replace(/['’]/g, "")} `;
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
		"la plagne",
		"les arcs",
		"kitzbuhel",
		"kitzbühel",
		"cortina",
		"cortina d'ampezzo",
		"laax",
		"saas fee",
		"saas-fee",
		"crans montana",
		"crans-montana",
		"andermatt",
		...extraNames,
	];
	const candidates = [
		...RESORTS_CATALOG.flatMap((resort) => [
			resort.name,
			resort.bookingQuery,
			resort.rentalQuery,
			resort.id.replace(/-/g, " "),
		]),
		...extras,
	]
		.map((name) => ({
			raw: name,
			norm: normalizeText(name).replace(/['’]/g, ""),
		}))
		.filter((row) => row.norm.length >= 4)
		.sort((a, b) => b.norm.length - a.norm.length);

	for (const row of candidates) {
		if (!norm.includes(` ${row.norm} `) && !norm.includes(row.norm)) continue;
		const label =
			RESORTS_CATALOG.find((resort) =>
				[resort.name, resort.bookingQuery, resort.rentalQuery]
					.map((n) => normalizeText(n).replace(/['’]/g, ""))
					.includes(row.norm),
			)?.name || row.raw.replace(/\b\w/g, (c) => c.toUpperCase());
		if (!found.some((item) => normalizeText(item) === normalizeText(label))) {
			found.push(label);
		}
	}
	return found;
}

export interface MatchedResortEvent {
	name: string;
	summary: string;
	sourceUrl?: string;
	datesLabel?: string;
	startDate?: string;
	endDate?: string;
	vibe?: "party" | "music" | "festival" | "sport";
	matchesTripDates?: boolean;
}

function monthInRange(month: number, startMonth: number, endMonth: number): boolean {
	if (startMonth <= endMonth) return month >= startMonth && month <= endMonth;
	return month >= startMonth || month <= endMonth;
}

function seasonMonthOrder(month: number): number {
	return month === 12 ? 0 : month;
}

function monthsLaterInSeason(
	months: number[],
	tripStartMonth: number,
	tripEndMonth: number,
): boolean {
	if (months.some((month) => monthInRange(month, tripStartMonth, tripEndMonth))) {
		return false;
	}
	const endOrder = seasonMonthOrder(tripEndMonth);
	return months.some((month) => {
		const order = seasonMonthOrder(month);
		return order > endOrder && order <= 4;
	});
}

function catalogEventOverlapsTrip(
	event: SeasonalEvent,
	startDate: string,
	endDate: string,
): boolean {
	if (!event.startDate || !event.endDate) return false;
	return event.startDate <= endDate && event.endDate >= startDate;
}

export function pickMatchingEvents(
	resort: AlpineResort,
	startDate: string,
	endDate: string,
	lang: "es" | "en",
): MatchedResortEvent[] {
	const startMonth = Number.parseInt(startDate.slice(5, 7), 10);
	const endMonth = Number.parseInt(endDate.slice(5, 7), 10);
	const picked: MatchedResortEvent[] = [];
	for (const ev of resort.seasonalEvents) {
		const matchesTripDates = catalogEventOverlapsTrip(ev, startDate, endDate);
		const laterInSeason =
			Boolean(ev.startDate && ev.startDate > endDate) ||
			(!ev.startDate &&
				!ev.endDate &&
				monthsLaterInSeason(ev.months, startMonth, endMonth));
		if (!matchesTripDates && !laterInSeason) continue;
		if (ev.endDate && ev.endDate < startDate) continue;
		picked.push({
			name: ev.name,
			summary: ev.summary[lang],
			sourceUrl: ev.sourceUrl || resort.eventsUrl,
			datesLabel: ev.datesLabel?.[lang],
			startDate: ev.startDate,
			endDate: ev.endDate,
			matchesTripDates,
		});
	}
	if (picked.length > 0) {
		return picked.sort((a, b) => Number(b.matchesTripDates) - Number(a.matchesTripDates));
	}
	if (resort.apresSkiSpots.length === 0) return [];
	const spots = resort.apresSkiSpots.slice(0, 2).join(" · ");
	return [
		{
			name: lang === "en" ? "Après-ski on these dates" : "Après-ski en estas fechas",
			summary:
				lang === "en"
					? `No dated festival overlaps this trip. Daily après-ski is around ${spots}.`
					: `Ningún festival fechado coincide con el viaje. El après-ski diario está en ${spots}.`,
			sourceUrl: resort.eventsUrl,
			datesLabel:
				lang === "en"
					? "Daily bars · no festival on these nights"
					: "Bares diarios · sin festival esas noches",
			matchesTripDates: false,
		},
	];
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
		pistesVideoUrl: "",
		apresSkiVideoUrl: "",
		pistesVideoId: "",
		apresSkiVideoId: "",
		webcamUrl: `https://www.google.com/search?q=${encodeURIComponent(`${params.name} official webcam`)}`,
		eventsUrl: `https://www.google.com/search?q=${encodeURIComponent(`${params.name} events ${new Date().getUTCFullYear()}`)}`,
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
	source: AlpineResort[] = RESORTS_CATALOG,
	skillLevel?: "beginner" | "intermediate" | "advanced" | "mixed",
): AlpineResort[] {
	const excluded = new Set(excludeIds);
	const pool = source.filter((r) => !excluded.has(r.id));
	const candidates = pool.length >= 3 ? pool : source;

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
				(4 - r.budgetTier) * 15 +
				r.elevationM / 80;
		}
		if (skillLevel === "beginner") {
			if (r.apresSki <= 2) score += 12;
			if (r.pisteKm >= 200) score += 18;
			if (r.id === "chamonix" || r.id === "zermatt" || r.id === "verbier") {
				score -= 40;
			}
		}
		if (skillLevel === "advanced") score += r.elevationM / 60;
		return { r, score };
	});

	scored.sort((a, b) => b.score - a.score);
	return scored.slice(0, 6).map((x) => x.r);
}
