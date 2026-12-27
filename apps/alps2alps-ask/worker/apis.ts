import {
	type AlpineResort,
	buildGoogleFlightsUrl,
	buildGoogleHotelsUrl,
	resolveOriginIata,
} from "./resorts";

export interface TransferQuote {
	live: boolean;
	totalPriceEur: number | null;
	vehicleName: string | null;
	maxPassengers: number | null;
	durationMinutes: number;
	distanceKm: number | null;
	returnPickupTime: string | null;
	quoteUrl: string;
	bookingUrl: string;
	note?: string;
}

export interface RentalQuote {
	live: boolean;
	pricePerPersonEur: number | null;
	inStorePriceEur: number | null;
	packName: string | null;
	composition: string | null;
	quoteUrl: string;
	bookingUrl: string;
	note?: string;
}

export interface DailySnowPoint {
	date: string;
	snowCm: number;
	tempMinC: number | null;
	tempMaxC: number | null;
}

export interface SnowData {
	source: "global-ski-forecast" | "open-meteo" | "unavailable";
	snow7dCm: number | null;
	snow14dCm: number | null;
	tempMinC: number | null;
	tempMaxC: number | null;
	summary: string;
	daily?: DailySnowPoint[];
}

export interface StayAndFlightsQuote {
	source: "serpapi-live" | "estimate";
	flightPerPersonEur: number;
	hotelTotalPerPersonEur: number;
	flightsUrl: string;
	hotelsUrl: string;
	label: string;
}

export interface EarlyFlightWarning {
	triggered: boolean;
	estimatedPickupTime: string;
	message: string;
}

export interface TripOptionCard {
	resortId: string;
	resortName: string;
	country: string;
	region: string;
	highlight: string;
	photoUrl: string;
	elevationM: number;
	pisteKm: number;
	apresSkiSpots: string[];
	matchingEvent: { name: string; summary: string } | null;
	pisteMapUrl: string;
	pistesVideoUrl: string;
	apresSkiVideoUrl: string;
	apresSkiScore: 1 | 2 | 3;
	recommended?: boolean;
	badgeLabel?: string;
	airportName: string;
	airportCode: string;
	originLabel: string;
	originIata: string;
	startDate: string;
	endDate: string;
	nights: number;
	skiDays: number;
	groupSize: number;
	transfer: TransferQuote;
	rental: RentalQuote;
	snow: SnowData;
	stayAndFlights: StayAndFlightsQuote;
	earlyFlightWarning: EarlyFlightWarning | null;
}

const BOOKING_BASE = "https://booking.alps2alps.com/api/public/v1";
const RENTAL_BASE = "https://ski-rental.alps2alps.com/api/public/v1";
const GSF_BASE = "https://globalskiforecast.com/api/forecast";
const OPEN_METEO_BASE = "https://api.open-meteo.com/v1/forecast";

function getEdgeCache(): Cache {
	return (caches as unknown as { default: Cache }).default;
}

async function cachedFetchJson<T>(
	url: string,
	ttlSeconds: number,
	cacheNamespace: string,
	ctx?: ExecutionContext,
): Promise<T | null> {
	const cache = getEdgeCache();
	const cacheKey = new Request(
		`https://alps2alps-ask.cache.local/${cacheNamespace}/${encodeURIComponent(url)}`,
		{ method: "GET" },
	);
	try {
		const hit = await cache.match(cacheKey);
		if (hit) {
			return (await hit.json()) as T;
		}
	} catch {
		// ignore cache read errors
	}

	const controller = new AbortController();
	const timer = setTimeout(() => controller.abort(), 8500);
	try {
		const res = await fetch(url, {
			method: "GET",
			headers: { Accept: "application/json", "User-Agent": "alps2alps-ask/1.0" },
			signal: controller.signal,
		});
		if (!res.ok) return null;
		const data = (await res.json()) as T;
		const toStore = new Response(JSON.stringify(data), {
			headers: {
				"Content-Type": "application/json",
				"Cache-Control": `public, max-age=${ttlSeconds}`,
			},
		});
		if (ctx) ctx.waitUntil(cache.put(cacheKey, toStore));
		else await cache.put(cacheKey, toStore).catch(() => {});
		return data;
	} catch {
		return null;
	} finally {
		clearTimeout(timer);
	}
}

interface BookingLocation {
	code: string;
	name: string;
	type: string;
	country?: string;
}

async function resolveBookingCode(
	query: string,
	preferredType: "airport" | "resort",
	ctx?: ExecutionContext,
): Promise<string | null> {
	const url = `${BOOKING_BASE}/locations/search?q=${encodeURIComponent(query)}`;
	const list = await cachedFetchJson<BookingLocation[]>(
		url,
		86400,
		"a2a-loc-v1",
		ctx,
	);
	if (!Array.isArray(list) || list.length === 0) return null;
	const exact = list.find((item) => item.type === preferredType);
	return (exact ?? list[0])?.code ?? null;
}

interface TransferOptionsResponse {
	quote_url?: string;
	route?: {
		from?: string;
		to?: string;
		distance_km?: number;
		duration_minutes?: number;
	};
	outbound?: {
		pick_up_date_time?: string;
		vehicles?: Array<{
			vehicle_type_id?: number;
			name?: string;
			price?: number;
			total_price?: number;
			max_passengers?: number;
			booking_url?: string;
		}>;
	};
	return?: {
		pick_up_date_time?: string;
	};
}

async function fetchTransferQuote(
	resort: AlpineResort,
	startDate: string,
	endDate: string,
	adults: number,
	sessionId: string,
	ctx?: ExecutionContext,
): Promise<TransferQuote> {
	const fallbackUrl = `https://booking.alps2alps.com/booking/quick-search?source=alps2alps-ask&currency=EUR`;
	const [fromCode, toCode] = await Promise.all([
		resolveBookingCode(resort.airportBookingQuery, "airport", ctx),
		resolveBookingCode(resort.bookingQuery, "resort", ctx),
	]);

	if (!fromCode || !toCode) {
		return {
			live: false,
			totalPriceEur: null,
			vehicleName: null,
			maxPassengers: null,
			durationMinutes: resort.approxTransferMin,
			distanceKm: null,
			returnPickupTime: null,
			quoteUrl: fallbackUrl,
			bookingUrl: fallbackUrl,
			note: "No se pudo resolver el código de ruta en Alps2Alps ahora mismo.",
		};
	}

	const params = new URLSearchParams({
		from: fromCode,
		to: toCode,
		date: startDate,
		time: "12:00",
		is_flight: "1",
		adults: String(adults),
		return: "1",
		return_date: endDate,
		return_time: "10:00",
		return_is_flight: "1",
		currency: "EUR",
		source: "alps2alps-ask",
		ai_session_id: sessionId,
	});
	const url = `${BOOKING_BASE}/transfer-options?${params.toString()}`;
	// Cache key excludes volatile ai_session_id so identical route+dates+pax reuse the 6h cache
	const cacheableUrl = `${BOOKING_BASE}/transfer-options?from=${fromCode}&to=${toCode}&date=${startDate}&return_date=${endDate}&adults=${adults}&currency=EUR`;

	const cache = getEdgeCache();
	const cacheKey = new Request(
		`https://alps2alps-ask.cache.local/a2a-transfer-v1/${encodeURIComponent(cacheableUrl)}`,
		{ method: "GET" },
	);

	let data: TransferOptionsResponse | null = null;
	try {
		const hit = await cache.match(cacheKey);
		if (hit) data = (await hit.json()) as TransferOptionsResponse;
	} catch {
		// ignore
	}

	if (!data) {
		const controller = new AbortController();
		const timer = setTimeout(() => controller.abort(), 9000);
		try {
			const res = await fetch(url, {
				headers: { Accept: "application/json", "User-Agent": "alps2alps-ask/1.0" },
				signal: controller.signal,
			});
			if (res.ok) {
				data = (await res.json()) as TransferOptionsResponse;
				const stored = new Response(JSON.stringify(data), {
					headers: {
						"Content-Type": "application/json",
						"Cache-Control": "public, max-age=21600",
					},
				});
				if (ctx) ctx.waitUntil(cache.put(cacheKey, stored));
				else await cache.put(cacheKey, stored).catch(() => {});
			}
		} catch {
			data = null;
		} finally {
			clearTimeout(timer);
		}
	}

	const quoteUrl =
		data?.quote_url ||
		`https://booking.alps2alps.com/booking/quick-search?${params.toString()}`;

	const vehicles = data?.outbound?.vehicles ?? [];
	const eligible = vehicles
		.filter(
			(v) =>
				typeof (v.total_price ?? v.price) === "number" &&
				(v.max_passengers == null || v.max_passengers >= adults),
		)
		.sort(
			(a, b) =>
				(a.total_price ?? (a.price ?? 9999) * 2) -
				(b.total_price ?? (b.price ?? 9999) * 2),
		);
	const best = eligible[0] ?? vehicles[0];

	if (!best) {
		return {
			live: false,
			totalPriceEur: null,
			vehicleName: null,
			maxPassengers: null,
			durationMinutes: data?.route?.duration_minutes ?? resort.approxTransferMin,
			distanceKm: data?.route?.distance_km ?? null,
			returnPickupTime: data?.return?.pick_up_date_time ?? null,
			quoteUrl,
			bookingUrl: quoteUrl,
			note: "Cotización en vivo temporalmente limitada; abre Alps2Alps para ver disponibilidad.",
		};
	}

	const totalPrice =
		typeof best.total_price === "number"
			? Math.round(best.total_price)
			: typeof best.price === "number"
				? Math.round(best.price * 2)
				: null;

	return {
		live: totalPrice !== null,
		totalPriceEur: totalPrice,
		vehicleName: best.name ?? null,
		maxPassengers: best.max_passengers ?? null,
		durationMinutes: data?.route?.duration_minutes ?? resort.approxTransferMin,
		distanceKm: data?.route?.distance_km ?? null,
		returnPickupTime: data?.return?.pick_up_date_time ?? null,
		quoteUrl,
		bookingUrl: best.booking_url || quoteUrl,
	};
}

interface RentalResortItem {
	id: number;
	name: string;
}

interface RentalOptionsResponse {
	quote_url?: string;
	offers?: Array<{
		name?: string;
		group?: string;
		age_group?: string;
		equipment?: Array<{
			composition?: string;
			price?: number;
			in_store_price?: number;
			booking_url?: string;
		}>;
	}>;
}

async function fetchRentalQuote(
	resort: AlpineResort,
	firstSkiDay: string,
	skiDays: number,
	ctx?: ExecutionContext,
): Promise<RentalQuote> {
	const fallbackUrl = "https://ski-rental.alps2alps.com/";
	const searchUrl = `${RENTAL_BASE}/resorts/search?q=${encodeURIComponent(resort.rentalQuery)}`;
	const resorts = await cachedFetchJson<RentalResortItem[]>(
		searchUrl,
		86400,
		"a2a-rental-resorts-v1",
		ctx,
	);
	const found = Array.isArray(resorts) ? resorts[0] : null;
	if (!found?.id) {
		return {
			live: false,
			pricePerPersonEur: null,
			inStorePriceEur: null,
			packName: null,
			composition: null,
			quoteUrl: fallbackUrl,
			bookingUrl: fallbackUrl,
		};
	}

	const params = new URLSearchParams({
		resort: String(found.id),
		first_day: firstSkiDay,
		days: String(Math.max(1, Math.min(14, skiDays))),
		currency: "EUR",
	});
	const optionsUrl = `${RENTAL_BASE}/rental-options?${params.toString()}`;
	const data = await cachedFetchJson<RentalOptionsResponse>(
		optionsUrl,
		21600,
		"a2a-rental-opt-v1",
		ctx,
	);

	const quoteUrl = data?.quote_url || fallbackUrl;
	const offers = data?.offers ?? [];
	const adultSki =
		offers.find(
			(o) =>
				(o.group || "").toUpperCase() === "SKI" &&
				(o.age_group || "").toLowerCase() === "adult",
		) ?? offers[0];

	const eqList = adultSki?.equipment ?? [];
	const skisBoots =
		eqList.find((e) =>
			(e.composition || "").toLowerCase().includes("skis + boots"),
		) ??
		eqList.find((e) => (e.composition || "").toLowerCase().includes("skis")) ??
		eqList[0];

	if (!skisBoots || typeof skisBoots.price !== "number") {
		return {
			live: false,
			pricePerPersonEur: null,
			inStorePriceEur: null,
			packName: adultSki?.name ?? null,
			composition: null,
			quoteUrl,
			bookingUrl: quoteUrl,
		};
	}

	return {
		live: true,
		pricePerPersonEur: Math.round(skisBoots.price),
		inStorePriceEur:
			typeof skisBoots.in_store_price === "number"
				? Math.round(skisBoots.in_store_price)
				: null,
		packName: adultSki?.name ?? "Adult Ski",
		composition: skisBoots.composition ?? "Skis + Boots",
		quoteUrl,
		bookingUrl: skisBoots.booking_url || quoteUrl,
	};
}

interface GsfResponse {
	consensus?: {
		time?: string[];
		snowfall_sum?: number[];
		temperature_2m_max?: number[];
		temperature_2m_min?: number[];
	};
}

interface OpenMeteoResponse {
	daily?: {
		time?: string[];
		snowfall_sum?: number[];
		temperature_2m_max?: number[];
		temperature_2m_min?: number[];
	};
}

function summarizeSnow(
	snow7d: number,
	tempMax: number | null,
	lang: "es" | "en",
): string {
	const isEn = lang === "en";
	if (snow7d >= 30) {
		return isEn ? "Fresh powder expected" : "Paquetón de nieve nueva";
	}
	if (snow7d >= 10) {
		return isEn ? "Fresh snowfall forecast" : "Nevadas previstas";
	}
	if (snow7d > 0) {
		return isEn ? "Light flurries · groomed pistes" : "Nevadas suaves · buena pista";
	}
	if (tempMax !== null && tempMax <= 2) {
		return isEn ? "Cold & sunny · firm snow" : "Frío y sol · nieve bien conservada";
	}
	return isEn ? "Dry & sunny conditions" : "Tiempo seco y soleado";
}

async function fetchSnowData(
	resort: AlpineResort,
	lang: "es" | "en",
	ctx?: ExecutionContext,
): Promise<SnowData> {
	const gsfUrl = `${GSF_BASE}/${encodeURIComponent(resort.gsfSlug)}`;
	const gsf = await cachedFetchJson<GsfResponse>(
		gsfUrl,
		10800,
		"gsf-snow-v1",
		ctx,
	);
	const gsfSnow = gsf?.consensus?.snowfall_sum;
	if (Array.isArray(gsfSnow) && gsfSnow.length > 0) {
		const snow7d = Math.round(
			gsfSnow.slice(0, 7).reduce((acc, v) => acc + (Number(v) || 0), 0),
		);
		const snow14d = Math.round(
			gsfSnow.slice(0, 14).reduce((acc, v) => acc + (Number(v) || 0), 0),
		);
		const tMaxArr = gsf?.consensus?.temperature_2m_max ?? [];
		const tMinArr = gsf?.consensus?.temperature_2m_min ?? [];
		const timeArr = gsf?.consensus?.time ?? [];
		const tempMax = tMaxArr.length ? Math.round(tMaxArr[0]) : null;
		const tempMin = tMinArr.length ? Math.round(tMinArr[0]) : null;
		const daily: DailySnowPoint[] = gsfSnow.slice(0, 7).map((v, i) => ({
			date: timeArr[i] || `D+${i + 1}`,
			snowCm: Math.round(Number(v) || 0),
			tempMinC: tMinArr[i] !== undefined ? Math.round(tMinArr[i]) : null,
			tempMaxC: tMaxArr[i] !== undefined ? Math.round(tMaxArr[i]) : null,
		}));
		return {
			source: "global-ski-forecast",
			snow7dCm: snow7d,
			snow14dCm: snow14d,
			tempMinC: tempMin,
			tempMaxC: tempMax,
			summary: summarizeSnow(snow7d, tempMax, lang),
			daily,
		};
	}

	// Fallback: Open-Meteo (free, no API key)
	const meteoUrl = `${OPEN_METEO_BASE}?latitude=${resort.lat}&longitude=${resort.lon}&daily=snowfall_sum,temperature_2m_max,temperature_2m_min&forecast_days=14&timezone=Europe%2FZurich`;
	const om = await cachedFetchJson<OpenMeteoResponse>(
		meteoUrl,
		10800,
		"om-snow-v1",
		ctx,
	);
	const omSnow = om?.daily?.snowfall_sum;
	if (Array.isArray(omSnow) && omSnow.length > 0) {
		const snow7d = Math.round(
			omSnow.slice(0, 7).reduce((acc, v) => acc + (Number(v) || 0), 0),
		);
		const snow14d = Math.round(
			omSnow.slice(0, 14).reduce((acc, v) => acc + (Number(v) || 0), 0),
		);
		const tMaxArr = om?.daily?.temperature_2m_max ?? [];
		const tMinArr = om?.daily?.temperature_2m_min ?? [];
		const timeArr = om?.daily?.time ?? [];
		const tempMax = tMaxArr.length ? Math.round(tMaxArr[0]) : null;
		const tempMin = tMinArr.length ? Math.round(tMinArr[0]) : null;
		const daily: DailySnowPoint[] = omSnow.slice(0, 7).map((v, i) => ({
			date: timeArr[i] || `D+${i + 1}`,
			snowCm: Math.round(Number(v) || 0),
			tempMinC: tMinArr[i] !== undefined ? Math.round(tMinArr[i]) : null,
			tempMaxC: tMaxArr[i] !== undefined ? Math.round(tMaxArr[i]) : null,
		}));
		return {
			source: "open-meteo",
			snow7dCm: snow7d,
			snow14dCm: snow14d,
			tempMinC: tempMin,
			tempMaxC: tempMax,
			summary: summarizeSnow(snow7d, tempMax, lang),
			daily,
		};
	}

	return {
		source: "unavailable",
		snow7dCm: null,
		snow14dCm: null,
		tempMinC: null,
		tempMaxC: null,
		summary:
			lang === "en"
				? "Live snow data unavailable"
				: "Previsión de nieve no disponible ahora",
	};
}

async function fetchStayAndFlights(
	resort: AlpineResort,
	originIata: string,
	startDate: string,
	endDate: string,
	nights: number,
	adults: number,
	lang: "es" | "en",
	serpApiKey?: string,
	ctx?: ExecutionContext,
): Promise<StayAndFlightsQuote> {
	const flightsUrl = buildGoogleFlightsUrl(
		originIata,
		resort.airportCode,
		startDate,
		endDate,
	);
	const hotelsUrl = buildGoogleHotelsUrl(
		resort.name,
		startDate,
		endDate,
		adults,
	);

	const fallbackFlight = resort.estFlightFromSpainEur;
	const fallbackHotelTotal = resort.estHotelPerNightPerPersonEur * Math.max(1, nights);

	if (serpApiKey?.trim()) {
		try {
			const fParams = new URLSearchParams({
				engine: "google_flights",
				departure_id: originIata,
				arrival_id: resort.airportCode,
				outbound_date: startDate,
				return_date: endDate,
				currency: "EUR",
				hl: lang,
				api_key: serpApiKey.trim(),
			});
			const hParams = new URLSearchParams({
				engine: "google_hotels",
				q: `${resort.name} ski hotel`,
				check_in_date: startDate,
				check_out_date: endDate,
				adults: String(adults),
				currency: "EUR",
				hl: lang,
				api_key: serpApiKey.trim(),
			});

			const [fData, hData] = await Promise.all([
				cachedFetchJson<{
					best_flights?: Array<{ price?: number }>;
					other_flights?: Array<{ price?: number }>;
				}>(
					`https://serpapi.com/search.json?${fParams.toString()}`,
					86400,
					"serp-flights-v1",
					ctx,
				),
				cachedFetchJson<{
					properties?: Array<{
						rate_per_night?: { extracted_lowest?: number };
						total_rate?: { extracted_lowest?: number };
					}>;
				}>(
					`https://serpapi.com/search.json?${hParams.toString()}`,
					86400,
					"serp-hotels-v1",
					ctx,
				),
			]);

			const liveFlight =
				fData?.best_flights?.[0]?.price ?? fData?.other_flights?.[0]?.price;
			const prop = hData?.properties?.find(
				(p) => p.total_rate?.extracted_lowest || p.rate_per_night?.extracted_lowest,
			);
			const liveHotelRoomTotal =
				prop?.total_rate?.extracted_lowest ??
				(prop?.rate_per_night?.extracted_lowest
					? prop.rate_per_night.extracted_lowest * nights
					: undefined);
			// Assume ~2 people per room for group hotel estimate when SerpApi returns room rate
			const liveHotelPerPerson = liveHotelRoomTotal
				? Math.round(liveHotelRoomTotal / Math.min(2, adults))
				: undefined;

			if (typeof liveFlight === "number" && typeof liveHotelPerPerson === "number") {
				return {
					source: "serpapi-live",
					flightPerPersonEur: Math.round(liveFlight),
					hotelTotalPerPersonEur: liveHotelPerPerson,
					flightsUrl,
					hotelsUrl,
					label: lang === "en" ? "Live Google Flights + Hotels" : "En vivo (Google Flights + Hotels)",
				};
			}
		} catch {
			// Fall through to honest estimate
		}
	}

	return {
		source: "estimate",
		flightPerPersonEur: fallbackFlight,
		hotelTotalPerPersonEur: fallbackHotelTotal,
		flightsUrl,
		hotelsUrl,
		label: lang === "en" ? "Rough estimate" : "Estimación orientativa",
	};
}

function computeEarlyFlightWarning(
	transfer: TransferQuote,
	lang: "es" | "en",
): EarlyFlightWarning | null {
	const durMin = transfer.durationMinutes;
	// Standard return flight at 10:00 + 2h10m airport buffer + transfer duration
	let pickupMinutesFromMidnight = 10 * 60 - 130 - durMin;
	if (transfer.returnPickupTime) {
		const m = transfer.returnPickupTime.match(/(\d{2}):(\d{2})/);
		if (m) {
			pickupMinutesFromMidnight =
				Number.parseInt(m[1], 10) * 60 + Number.parseInt(m[2], 10);
		}
	}

	if (pickupMinutesFromMidnight >= 6 * 60 && durMin < 160) {
		return null;
	}

	const normalized = ((pickupMinutesFromMidnight % 1440) + 1440) % 1440;
	const hh = String(Math.floor(normalized / 60)).padStart(2, "0");
	const mm = String(normalized % 60).padStart(2, "0");
	const pickupLabel = `${hh}:${mm}`;
	const h = Math.floor(durMin / 60);
	const m = durMin % 60;
	const durLabel = h > 0 ? `${h}h ${String(m).padStart(2, "0")}m` : `${m}m`;

	return {
		triggered: true,
		estimatedPickupTime: pickupLabel,
		message:
			lang === "en"
				? `Early flight alert: with a ${durLabel} transfer + airport buffer, a 10:00 flight requires pickup around ${pickupLabel}. Prefer an afternoon return flight.`
				: `Aviso vuelo madrugador: con ${durLabel} de transfer + margen aeropuerto, un vuelo a las 10:00 exige recogida sobre las ${pickupLabel}. Conviene vuelta por la tarde.`,
	};
}

export async function buildTripOptionCard(params: {
	resort: AlpineResort;
	origin?: string;
	startDate: string;
	endDate: string;
	nights: number;
	skiDays: number;
	groupSize: number;
	sessionId: string;
	lang: "es" | "en";
	serpApiKey?: string;
	ctx?: ExecutionContext;
}): Promise<TripOptionCard> {
	const {
		resort,
		origin,
		startDate,
		endDate,
		nights,
		skiDays,
		groupSize,
		sessionId,
		lang,
		serpApiKey,
		ctx,
	} = params;
	const originInfo = resolveOriginIata(origin);

	const [transfer, rental, snow, stayAndFlights] = await Promise.all([
		fetchTransferQuote(resort, startDate, endDate, groupSize, sessionId, ctx),
		fetchRentalQuote(resort, startDate, skiDays, ctx),
		fetchSnowData(resort, lang, ctx),
		fetchStayAndFlights(
			resort,
			originInfo.iata,
			startDate,
			endDate,
			nights,
			groupSize,
			lang,
			serpApiKey,
			ctx,
		),
	]);

	const startMonth = Number.parseInt(startDate.slice(5, 7), 10);
	const matchedEv =
		resort.seasonalEvents.find((ev) => ev.months.includes(startMonth)) ??
		resort.seasonalEvents[0] ??
		null;

	return {
		resortId: resort.id,
		resortName: resort.name,
		country: resort.country[lang],
		region: resort.region,
		highlight: resort.highlights[lang],
		photoUrl: resort.photoUrl,
		elevationM: resort.elevationM,
		pisteKm: resort.pisteKm,
		apresSkiSpots: resort.apresSkiSpots,
		matchingEvent: matchedEv
			? { name: matchedEv.name, summary: matchedEv.summary[lang] }
			: null,
		pisteMapUrl: resort.pisteMapUrl,
		pistesVideoUrl: resort.pistesVideoUrl,
		apresSkiVideoUrl: resort.apresSkiVideoUrl,
		apresSkiScore: resort.apresSki,
		airportName: resort.airportName,
		airportCode: resort.airportCode,
		originLabel: originInfo.label,
		originIata: originInfo.iata,
		startDate,
		endDate,
		nights,
		skiDays,
		groupSize,
		transfer,
		rental,
		snow,
		stayAndFlights,
		earlyFlightWarning: computeEarlyFlightWarning(transfer, lang),
	};
}
