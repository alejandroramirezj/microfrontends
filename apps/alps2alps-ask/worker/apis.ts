import {
	type AlpineResort,
	type ArrivalAirport,
	buildGoogleFlightsUrl,
	buildGoogleHotelsUrl,
	extractYoutubeId,
	findCatalogResort,
	makeLiveResort,
	pickMatchingEvents,
	resolveArrivalAirport,
	resolveOriginIata,
	youtubeWatchUrl,
} from "./resorts";
import type { MatchedResortEvent } from "./resorts";
import {
	type ProgressFn,
	emitProgress,
	formatEur,
} from "./progress";
import {
	FIRECRAWL_TIMEOUT_MS,
	SKIPASS_TTL_SECONDS,
	batchScrapeMarkdown,
	eventIsUpcomingAfterTrip,
	eventOverlapsTripDates,
	extractResortEvents,
	extractSkiPassPriceFromText,
	extractSkiPassWithAi,
	sanitizeResortEvents,
	scrapeUrlMarkdown,
	searchSkiPassHits,
} from "./firecrawl";
import type { ResortEventExtract } from "./firecrawl";

export interface TransferQuote {
	live: boolean;
	cached?: boolean;
	totalPriceEur: number | null;
	vehicleName: string | null;
	vehicleTypeId: number | null;
	maxPassengers: number | null;
	durationMinutes: number;
	distanceKm: number | null;
	returnPickupTime: string | null;
	quoteUrl: string;
	bookingUrl: string;
	fromCode?: string | null;
	toCode?: string | null;
	note?: string;
}

export interface RentalQuote {
	live: boolean;
	cached?: boolean;
	pricePerPersonEur: number | null;
	inStorePriceEur: number | null;
	packName: string | null;
	composition: string | null;
	shopCount: number | null;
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
	forecastLabel: string;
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

export interface SkiPassQuote {
	available: boolean;
	cached: boolean;
	pricePerDayEur: number | null;
	passName: string | null;
	sourceUrl: string | null;
	label: string;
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
	matchingEvent: MatchedResortEvent | null;
	matchingEvents: MatchedResortEvent[];
	honestTradeoff?: string;
	pisteMapUrl: string;
	pistesVideoUrl: string;
	apresSkiVideoUrl: string;
	pistesVideoId: string;
	apresSkiVideoId: string;
	webcamUrl: string;
	eventsUrl: string;
	apresSkiScore: 1 | 2 | 3;
	recommended?: boolean;
	badgeLabel?: string;
	unavailable?: boolean;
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
	skiPass: SkiPassQuote;
	stayAndFlights: StayAndFlightsQuote;
	earlyFlightWarning: EarlyFlightWarning | null;
}

export interface DayQuote {
	startDate: string;
	endDate: string;
	weekdayLabel: string;
	totalPriceEur: number | null;
	perPersonEur: number | null;
	vehicleName: string | null;
	vehicleTypeId: number | null;
	quoteUrl: string;
	bookingUrl: string;
	live: boolean;
	error?: string;
}

export interface DayComparison {
	resortId: string;
	resortName: string;
	airportCode: string;
	groupSize: number;
	vehicleClass: string | null;
	days: DayQuote[];
	cheapestStartDate: string | null;
	savingsTotalEur: number | null;
	savingsPerPersonEur: number | null;
	cheapestBookingUrl: string | null;
	cheapestQuoteUrl: string | null;
}

const BOOKING_BASE = "https://booking.alps2alps.com/api/public/v1";
const RENTAL_BASE = "https://ski-rental.alps2alps.com/api/public/v1";
const GSF_BASE = "https://globalskiforecast.com/api/forecast";
const OPEN_METEO_BASE = "https://api.open-meteo.com/v1/forecast";

function getEdgeCache(): Cache {
	return (caches as unknown as { default: Cache }).default;
}

function money(value: number): number {
	return Math.round(value * 100) / 100;
}

async function cachedFetchJson<T>(
	url: string,
	ttlSeconds: number,
	cacheNamespace: string,
	ctx?: ExecutionContext,
	timeoutMs = 8500,
): Promise<{ data: T | null; cached: boolean }> {
	const cache = getEdgeCache();
	const cacheKey = new Request(
		`https://alps2alps-ask.cache.local/${cacheNamespace}/${encodeURIComponent(url)}`,
		{ method: "GET" },
	);
	try {
		const hit = await cache.match(cacheKey);
		if (hit) {
			return { data: (await hit.json()) as T, cached: true };
		}
	} catch {
		// ignore cache read errors
	}

	try {
		const res = await fetch(url, {
			method: "GET",
			headers: { Accept: "application/json", "User-Agent": "alps2alps-ask/1.0" },
			signal: AbortSignal.timeout(timeoutMs),
		});
		if (!res.ok) return { data: null, cached: false };
		const data = (await res.json()) as T;
		const toStore = new Response(JSON.stringify(data), {
			headers: {
				"Content-Type": "application/json",
				"Cache-Control": `public, max-age=${ttlSeconds}`,
			},
		});
		if (ctx) ctx.waitUntil(cache.put(cacheKey, toStore));
		else await cache.put(cacheKey, toStore).catch(() => {});
		return { data, cached: false };
	} catch {
		return { data: null, cached: false };
	}
}

export interface BookingLocation {
	code: string;
	name: string;
	type: string;
	country?: string;
}

export async function searchBookingLocations(
	query: string,
	ctx?: ExecutionContext,
): Promise<BookingLocation[]> {
	const url = `${BOOKING_BASE}/locations/search?q=${encodeURIComponent(query)}`;
	const { data } = await cachedFetchJson<BookingLocation[]>(
		url,
		86400,
		"a2a-loc-v1",
		ctx,
	);
	return Array.isArray(data) ? data : [];
}

async function resolveBookingCode(
	query: string,
	preferredType: "airport" | "resort",
	ctx?: ExecutionContext,
): Promise<string | null> {
	const list = await searchBookingLocations(query, ctx);
	if (list.length === 0) return null;
	const exact = list.find((item) => item.type === preferredType);
	return (exact ?? list[0])?.code ?? null;
}

export async function resolveArrivalAirportLive(
	input: string | undefined,
	ctx?: ExecutionContext,
): Promise<ArrivalAirport> {
	const resolved = resolveArrivalAirport(input) ?? resolveArrivalAirport("GVA")!;
	const list = await searchBookingLocations(resolved.bookingQuery, ctx);
	const airportHit = list.find((item) => item.type === "airport");
	if (airportHit) {
		return {
			...resolved,
			name: airportHit.name,
			bookingQuery: airportHit.name,
		};
	}
	return resolved;
}

interface RentalResortItem {
	id: number;
	name: string;
	country?: string;
	latitude?: number;
	longitude?: number;
}

export async function lookupLiveResort(
	name: string,
	airport: ArrivalAirport,
	ctx?: ExecutionContext,
): Promise<AlpineResort | null> {
	const catalog = findCatalogResort(name);
	if (catalog) {
		return makeLiveResort({
			name: catalog.name,
			country: catalog.country.en,
			lat: catalog.lat,
			lon: catalog.lon,
			airport,
		});
	}

	const [bookingHits, rentalHits] = await Promise.all([
		searchBookingLocations(name, ctx),
		cachedFetchJson<RentalResortItem[]>(
			`${RENTAL_BASE}/resorts/search?q=${encodeURIComponent(name)}`,
			86400,
			"a2a-rental-resorts-v1",
			ctx,
		),
	]);
	const bookingResort = bookingHits.find((item) => item.type === "resort");
	const rentalResort = Array.isArray(rentalHits.data) ? rentalHits.data[0] : null;
	if (!bookingResort && !rentalResort) return null;
	return makeLiveResort({
		name: bookingResort?.name || rentalResort?.name || name,
		country: bookingResort?.country || rentalResort?.country,
		lat: rentalResort?.latitude,
		lon: rentalResort?.longitude,
		airport,
	});
}

interface TransferVehicle {
	vehicle_type_id?: number;
	name?: string;
	price?: number;
	total_price?: number;
	max_passengers?: number;
	booking_url?: string;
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
		vehicles?: TransferVehicle[];
	};
	return?: {
		pick_up_date_time?: string;
	};
}

function pickVehicle(
	vehicles: TransferVehicle[],
	adults: number,
	vehicleTypeId?: number | null,
): TransferVehicle | undefined {
	const eligible = vehicles
		.filter(
			(v) =>
				typeof (v.total_price ?? v.price) === "number" &&
				(v.max_passengers == null || v.max_passengers >= adults),
		)
		.slice()
		.sort(
			(a, b) =>
				(a.total_price ?? (a.price ?? 9999) * 2) -
				(b.total_price ?? (b.price ?? 9999) * 2),
		);
	if (vehicleTypeId != null) {
		const sameClass = eligible.find((v) => v.vehicle_type_id === vehicleTypeId);
		if (sameClass) return sameClass;
	}
	return eligible[0] ?? vehicles[0];
}

export async function fetchTransferQuote(params: {
	resort: AlpineResort;
	startDate: string;
	endDate: string;
	adults: number;
	sessionId: string;
	arrivalAirport?: ArrivalAirport | null;
	vehicleTypeId?: number | null;
	lang?: "es" | "en";
	ctx?: ExecutionContext;
	onProgress?: ProgressFn;
}): Promise<TransferQuote> {
	const {
		resort,
		startDate,
		endDate,
		adults,
		sessionId,
		arrivalAirport,
		vehicleTypeId,
		lang = "es",
		ctx,
		onProgress,
	} = params;
	const airportQuery =
		arrivalAirport?.bookingQuery || resort.airportBookingQuery;
	const airportLabel = arrivalAirport?.iata || resort.airportCode;
	const started = Date.now();
	await emitProgress(onProgress, {
		provider: "alps2alps_booking",
		status: "running",
		resortId: resort.id,
		message:
			lang === "en"
				? `Checking Alps2Alps Booking API (${airportLabel} → ${resort.name})…`
				: `Consultando Booking API de Alps2Alps (${airportLabel} → ${resort.name})…`,
	});

	const fallbackUrl = `https://booking.alps2alps.com/booking/quick-search?source=alps2alps-ask&currency=EUR`;
	const [fromCode, toCode] = await Promise.all([
		resolveBookingCode(airportQuery, "airport", ctx),
		resolveBookingCode(resort.bookingQuery, "resort", ctx),
	]);

	if (!fromCode || !toCode) {
		await emitProgress(onProgress, {
			provider: "alps2alps_booking",
			status: "error",
			latencyMs: Date.now() - started,
			resortId: resort.id,
			message:
				lang === "en"
					? `Could not resolve ${airportLabel} → ${resort.name}`
					: `No se pudo resolver ${airportLabel} → ${resort.name}`,
		});
		return {
			live: false,
			totalPriceEur: null,
			vehicleName: null,
			vehicleTypeId: null,
			maxPassengers: null,
			durationMinutes: resort.approxTransferMin,
			distanceKm: null,
			returnPickupTime: null,
			quoteUrl: fallbackUrl,
			bookingUrl: fallbackUrl,
			fromCode,
			toCode,
			note:
				lang === "en"
					? "Alps2Alps could not resolve this route right now."
					: "No se pudo resolver el código de ruta en Alps2Alps ahora mismo.",
		};
	}

	const queryParams = new URLSearchParams({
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
	const url = `${BOOKING_BASE}/transfer-options?${queryParams.toString()}`;
	const cacheableUrl = `${BOOKING_BASE}/transfer-options?from=${fromCode}&to=${toCode}&date=${startDate}&return_date=${endDate}&adults=${adults}&currency=EUR`;

	const cache = getEdgeCache();
	const cacheKey = new Request(
		`https://alps2alps-ask.cache.local/a2a-transfer-v2/${encodeURIComponent(cacheableUrl)}`,
		{ method: "GET" },
	);

	let data: TransferOptionsResponse | null = null;
	let cached = false;
	try {
		const hit = await cache.match(cacheKey);
		if (hit) {
			data = (await hit.json()) as TransferOptionsResponse;
			cached = true;
		}
	} catch {
		// ignore
	}

	if (!data) {
		try {
			const res = await fetch(url, {
				headers: { Accept: "application/json", "User-Agent": "alps2alps-ask/1.0" },
				signal: AbortSignal.timeout(9000),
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
		}
	}

	const quoteUrl =
		data?.quote_url ||
		`https://booking.alps2alps.com/booking/quick-search?${queryParams.toString()}`;

	const vehicles = data?.outbound?.vehicles ?? [];
	const best = pickVehicle(vehicles, adults, vehicleTypeId);

	if (!best) {
		await emitProgress(onProgress, {
			provider: "alps2alps_booking",
			status: "error",
			latencyMs: Date.now() - started,
			resortId: resort.id,
			message:
				lang === "en"
					? `No live transfer price for ${resort.name}`
					: `Sin precio de transfer en vivo para ${resort.name}`,
		});
		return {
			live: false,
			cached,
			totalPriceEur: null,
			vehicleName: null,
			vehicleTypeId: null,
			maxPassengers: null,
			durationMinutes: data?.route?.duration_minutes ?? resort.approxTransferMin,
			distanceKm: data?.route?.distance_km ?? null,
			returnPickupTime: data?.return?.pick_up_date_time ?? null,
			quoteUrl,
			bookingUrl: quoteUrl,
			fromCode,
			toCode,
			note:
				lang === "en"
					? "Live transfer quote unavailable for this route."
					: "Cotización de transfer no disponible para esta ruta.",
		};
	}

	const totalPrice =
		typeof best.total_price === "number"
			? money(best.total_price)
			: typeof best.price === "number"
				? money(best.price * 2)
				: null;

	await emitProgress(onProgress, {
		provider: "alps2alps_booking",
		status: cached ? "cached" : "done",
		latencyMs: Date.now() - started,
		resortId: resort.id,
		message:
			totalPrice !== null
				? `✓ ${formatEur(totalPrice, lang)} (${lang === "en" ? "return" : "ida y vuelta"})`
				: lang === "en"
					? "Transfer quote incomplete"
					: "Cotización de transfer incompleta",
	});

	return {
		live: totalPrice !== null,
		cached,
		totalPriceEur: totalPrice,
		vehicleName: best.name ?? null,
		vehicleTypeId: best.vehicle_type_id ?? null,
		maxPassengers: best.max_passengers ?? null,
		durationMinutes: data?.route?.duration_minutes ?? resort.approxTransferMin,
		distanceKm: data?.route?.distance_km ?? null,
		returnPickupTime: data?.return?.pick_up_date_time ?? null,
		quoteUrl,
		bookingUrl: best.booking_url || quoteUrl,
		fromCode,
		toCode,
	};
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

interface ShopsResponse {
	data?: Array<{ id: number; name: string }>;
	total?: number;
}

async function fetchRentalQuote(params: {
	resort: AlpineResort;
	firstSkiDay: string;
	skiDays: number;
	lang: "es" | "en";
	ctx?: ExecutionContext;
	onProgress?: ProgressFn;
}): Promise<RentalQuote> {
	const { resort, firstSkiDay, skiDays, lang, ctx, onProgress } = params;
	const started = Date.now();
	await emitProgress(onProgress, {
		provider: "alps2alps_rental",
		status: "running",
		resortId: resort.id,
		message:
			lang === "en"
				? "Checking Alps2Alps Ski Rental API…"
				: "Consultando Ski Rental API de Alps2Alps…",
	});

	const fallbackUrl = "https://ski-rental.alps2alps.com/";
	const searchUrl = `${RENTAL_BASE}/resorts/search?q=${encodeURIComponent(resort.rentalQuery)}`;
	const resortsHit = await cachedFetchJson<RentalResortItem[]>(
		searchUrl,
		86400,
		"a2a-rental-resorts-v1",
		ctx,
	);
	const found = Array.isArray(resortsHit.data) ? resortsHit.data[0] : null;
	if (!found?.id) {
		await emitProgress(onProgress, {
			provider: "alps2alps_rental",
			status: "error",
			latencyMs: Date.now() - started,
			resortId: resort.id,
			message:
				lang === "en"
					? `No rental resort match for ${resort.name}`
					: `Sin estación de alquiler para ${resort.name}`,
		});
		return {
			live: false,
			pricePerPersonEur: null,
			inStorePriceEur: null,
			packName: null,
			composition: null,
			shopCount: null,
			quoteUrl: fallbackUrl,
			bookingUrl: fallbackUrl,
		};
	}

	const rentalParams = new URLSearchParams({
		resort: String(found.id),
		first_day: firstSkiDay,
		days: String(Math.max(1, Math.min(14, skiDays))),
		currency: "EUR",
	});
	const optionsUrl = `${RENTAL_BASE}/rental-options?${rentalParams.toString()}`;
	const shopsUrl = `${RENTAL_BASE}/shops?resort_id=${found.id}`;
	const [optionsHit, shopsHit] = await Promise.all([
		cachedFetchJson<RentalOptionsResponse>(
			optionsUrl,
			21600,
			"a2a-rental-opt-v1",
			ctx,
		),
		cachedFetchJson<ShopsResponse>(shopsUrl, 86400, "a2a-rental-shops-v1", ctx),
	]);

	const data = optionsHit.data;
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

	const shopCount =
		typeof shopsHit.data?.total === "number"
			? shopsHit.data.total
			: Array.isArray(shopsHit.data?.data)
				? shopsHit.data.data.length
				: null;
	const cached = optionsHit.cached || shopsHit.cached;

	if (!skisBoots || typeof skisBoots.price !== "number") {
		await emitProgress(onProgress, {
			provider: "alps2alps_rental",
			status: "error",
			latencyMs: Date.now() - started,
			resortId: resort.id,
			message:
				lang === "en"
					? `Rental price unavailable for ${resort.name}`
					: `Precio de alquiler no disponible en ${resort.name}`,
		});
		return {
			live: false,
			cached,
			pricePerPersonEur: null,
			inStorePriceEur: null,
			packName: adultSki?.name ?? null,
			composition: null,
			shopCount,
			quoteUrl,
			bookingUrl: quoteUrl,
		};
	}

	await emitProgress(onProgress, {
		provider: "alps2alps_rental",
		status: cached ? "cached" : "done",
		latencyMs: Date.now() - started,
		resortId: resort.id,
		message:
			shopCount !== null
				? lang === "en"
					? `✓ ${shopCount} shops available`
					: `✓ ${shopCount} tiendas disponibles`
				: `✓ ${formatEur(money(skisBoots.price), lang)}/p`,
	});

	return {
		live: true,
		cached,
		pricePerPersonEur: money(skisBoots.price),
		inStorePriceEur:
			typeof skisBoots.in_store_price === "number"
				? money(skisBoots.in_store_price)
				: null,
		packName: adultSki?.name ?? "Adult Ski",
		composition: skisBoots.composition ?? "Skis + Boots",
		shopCount,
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

function forecastLabel(lang: "es" | "en"): string {
	return lang === "en" ? "Next 7 days forecast" : "Previsión próximos 7 días";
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

function snowFromSeries(
	source: SnowData["source"],
	snowArr: number[],
	tMaxArr: number[],
	tMinArr: number[],
	timeArr: string[],
	lang: "es" | "en",
): SnowData {
	const snow7d = Math.round(
		snowArr.slice(0, 7).reduce((acc, v) => acc + (Number(v) || 0), 0),
	);
	const snow14d = Math.round(
		snowArr.slice(0, 14).reduce((acc, v) => acc + (Number(v) || 0), 0),
	);
	const tempMax = tMaxArr.length ? Math.round(tMaxArr[0]) : null;
	const tempMin = tMinArr.length ? Math.round(tMinArr[0]) : null;
	const daily: DailySnowPoint[] = snowArr.slice(0, 7).map((v, i) => ({
		date: timeArr[i] || `D+${i + 1}`,
		snowCm: Math.round(Number(v) || 0),
		tempMinC: tMinArr[i] !== undefined ? Math.round(tMinArr[i]) : null,
		tempMaxC: tMaxArr[i] !== undefined ? Math.round(tMaxArr[i]) : null,
	}));
	return {
		source,
		snow7dCm: snow7d,
		snow14dCm: snow14d,
		tempMinC: tempMin,
		tempMaxC: tempMax,
		summary: summarizeSnow(snow7d, tempMax, lang),
		forecastLabel: forecastLabel(lang),
		daily,
	};
}

async function fetchSnowData(params: {
	resort: AlpineResort;
	lang: "es" | "en";
	ctx?: ExecutionContext;
	onProgress?: ProgressFn;
}): Promise<SnowData> {
	const { resort, lang, ctx, onProgress } = params;
	const started = Date.now();
	await emitProgress(onProgress, {
		provider: "snow",
		status: "running",
		resortId: resort.id,
		message:
			lang === "en"
				? "Checking snow on Global Ski Forecast / Open-Meteo…"
				: "Consultando nieve en Global Ski Forecast / Open-Meteo…",
	});

	const gsfUrl = `${GSF_BASE}/${encodeURIComponent(resort.gsfSlug)}`;
	const gsfHit = await cachedFetchJson<GsfResponse>(
		gsfUrl,
		10800,
		"gsf-snow-v1",
		ctx,
	);
	const gsfSnow = gsfHit.data?.consensus?.snowfall_sum;
	if (Array.isArray(gsfSnow) && gsfSnow.length > 0) {
		const snow = snowFromSeries(
			"global-ski-forecast",
			gsfSnow,
			gsfHit.data?.consensus?.temperature_2m_max ?? [],
			gsfHit.data?.consensus?.temperature_2m_min ?? [],
			gsfHit.data?.consensus?.time ?? [],
			lang,
		);
		await emitProgress(onProgress, {
			provider: "snow",
			status: gsfHit.cached ? "cached" : "done",
			latencyMs: Date.now() - started,
			resortId: resort.id,
			message: `✓ ${snow.snow7dCm ?? 0} cm · ${snow.forecastLabel}`,
		});
		return snow;
	}

	const meteoUrl = `${OPEN_METEO_BASE}?latitude=${resort.lat}&longitude=${resort.lon}&daily=snowfall_sum,temperature_2m_max,temperature_2m_min&forecast_days=14&timezone=Europe%2FZurich`;
	const omHit = await cachedFetchJson<OpenMeteoResponse>(
		meteoUrl,
		10800,
		"om-snow-v1",
		ctx,
	);
	const omSnow = omHit.data?.daily?.snowfall_sum;
	if (Array.isArray(omSnow) && omSnow.length > 0) {
		const snow = snowFromSeries(
			"open-meteo",
			omSnow,
			omHit.data?.daily?.temperature_2m_max ?? [],
			omHit.data?.daily?.temperature_2m_min ?? [],
			omHit.data?.daily?.time ?? [],
			lang,
		);
		await emitProgress(onProgress, {
			provider: "snow",
			status: omHit.cached ? "cached" : "done",
			latencyMs: Date.now() - started,
			resortId: resort.id,
			message: `✓ ${snow.snow7dCm ?? 0} cm · ${snow.forecastLabel}`,
		});
		return snow;
	}

	await emitProgress(onProgress, {
		provider: "snow",
		status: "error",
		latencyMs: Date.now() - started,
		resortId: resort.id,
		message:
			lang === "en"
				? "Live snow data unavailable"
				: "Previsión de nieve no disponible ahora",
	});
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
		forecastLabel: forecastLabel(lang),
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
	const flightsUrl = originIata
		? buildGoogleFlightsUrl(originIata, resort.airportCode, startDate, endDate)
		: `https://www.google.com/travel/flights?q=${encodeURIComponent(`Flights to ${resort.airportCode} on ${startDate} through ${endDate}`)}&curr=EUR`;
	const hotelsUrl = buildGoogleHotelsUrl(
		resort.name,
		startDate,
		endDate,
		adults,
	);

	const fallbackFlight = resort.estFlightFromSpainEur;
	const fallbackHotelTotal = resort.estHotelPerNightPerPersonEur * Math.max(1, nights);

	if (serpApiKey?.trim() && originIata) {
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

			const [fHit, hHit] = await Promise.all([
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
				fHit.data?.best_flights?.[0]?.price ?? fHit.data?.other_flights?.[0]?.price;
			const prop = hHit.data?.properties?.find(
				(p) => p.total_rate?.extracted_lowest || p.rate_per_night?.extracted_lowest,
			);
			const liveHotelRoomTotal =
				prop?.total_rate?.extracted_lowest ??
				(prop?.rate_per_night?.extracted_lowest
					? prop.rate_per_night.extracted_lowest * nights
					: undefined);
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

export function computeEarlyFlightWarning(
	transfer: TransferQuote,
	lang: "es" | "en",
): EarlyFlightWarning | null {
	const durMin = transfer.durationMinutes;
	let pickupMinutesFromMidnight = 10 * 60 - 130 - durMin;
	if (transfer.returnPickupTime) {
		const m = transfer.returnPickupTime.match(/(\d{2}):(\d{2})/);
		if (m) {
			pickupMinutesFromMidnight =
				Number.parseInt(m[1], 10) * 60 + Number.parseInt(m[2], 10);
		}
	}

	const earlyCutoff = 6 * 60 + 30;
	if (pickupMinutesFromMidnight > earlyCutoff && durMin < 160) {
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
				? `Early pickup alert: return pickup is around ${pickupLabel} (${durLabel} transfer). A 10:00 flight needs an early start — prefer an afternoon return.`
				: `Aviso de recogida temprana: la vuelta sale sobre las ${pickupLabel} (${durLabel} de transfer). Un vuelo a las 10:00 implica madrugar — conviene volver por la tarde.`,
	};
}

interface SkiPassCacheRecord {
	pricePerDayEur: number;
	passName: string;
	sourceUrl: string;
	fetchedAt: string;
}

function skipassKvKey(resortId: string): string {
	return `skipass:v1:${resortId}`;
}

function unavailableSkiPass(lang: "es" | "en"): SkiPassQuote {
	return {
		available: false,
		cached: false,
		pricePerDayEur: null,
		passName: null,
		sourceUrl: null,
		label:
			lang === "en"
				? "Ski pass price unavailable"
				: "Precio de forfait no disponible",
	};
}

function skiPassFromRecord(
	record: SkiPassCacheRecord,
	cached: boolean,
	lang: "es" | "en",
): SkiPassQuote {
	return {
		available: true,
		cached,
		pricePerDayEur: record.pricePerDayEur,
		passName: record.passName,
		sourceUrl: record.sourceUrl,
		label:
			lang === "en"
				? `Ski pass (via Firecrawl${cached ? " · cache" : ""})`
				: `Forfait (vía Firecrawl${cached ? " · caché" : ""})`,
	};
}

export interface FirecrawlRefreshResult {
	ok: boolean;
	status: number;
	error: string | null;
	quote: SkiPassQuote;
	events?: {
		ok: boolean;
		status: number;
		error: string | null;
		count: number;
		events: ResortEventExtract[];
	};
}

async function readSkipassRecord(
	kv: KVNamespace | undefined,
	resortId: string,
): Promise<SkiPassCacheRecord | null> {
	if (!kv) return null;
	try {
		const raw = await kv.get(skipassKvKey(resortId));
		if (!raw) return null;
		const record = JSON.parse(raw) as SkiPassCacheRecord;
		return typeof record.pricePerDayEur === "number" ? record : null;
	} catch {
		return null;
	}
}

async function writeSkipassRecord(
	kv: KVNamespace | undefined,
	resortId: string,
	record: SkiPassCacheRecord,
	ctx?: ExecutionContext,
): Promise<void> {
	if (!kv) return;
	const write = kv.put(skipassKvKey(resortId), JSON.stringify(record), {
		expirationTtl: SKIPASS_TTL_SECONDS,
	});
	if (ctx) ctx.waitUntil(write);
	else await write.catch(() => {});
}

export async function fetchSkiPassPrice(params: {
	resort: AlpineResort;
	lang: "es" | "en";
	apiKey?: string;
	kv?: KVNamespace;
	ctx?: ExecutionContext;
	ai?: Ai;
	onProgress?: ProgressFn;
	allowLiveFetch?: boolean;
}): Promise<SkiPassQuote> {
	const { resort, lang, apiKey, kv, ctx, ai, onProgress } = params;
	const started = Date.now();
	await emitProgress(onProgress, {
		provider: "firecrawl_skipass",
		status: "running",
		resortId: resort.id,
		message:
			lang === "en"
				? "Checking cached ski-pass prices…"
				: "Consultando forfaits en caché…",
	});

	const cached = await readSkipassRecord(kv, resort.id);
	if (cached) {
		await emitProgress(onProgress, {
			provider: "firecrawl_skipass",
			status: "cached",
			latencyMs: Date.now() - started,
			resortId: resort.id,
			message: `✓ ${formatEur(cached.pricePerDayEur, lang)}/${lang === "en" ? "day" : "día"} (${lang === "en" ? "cache" : "caché"})`,
		});
		return skiPassFromRecord(cached, true, lang);
	}

	if (apiKey?.trim() && kv && ctx) {
		ctx.waitUntil(
			refreshSkiPassCache({
				resort,
				apiKey: apiKey.trim(),
				kv,
				ai,
			}).then(() => undefined),
		);
	}

	await emitProgress(onProgress, {
		provider: "firecrawl_skipass",
		status: apiKey?.trim() ? "cached" : "done",
		latencyMs: Date.now() - started,
		resortId: resort.id,
		message:
			lang === "en"
				? apiKey?.trim()
					? "Ski-pass cache miss · refreshing in background"
					: "Firecrawl key not set · ski pass skipped"
				: apiKey?.trim()
					? "Forfait no cacheado · actualizando en segundo plano"
					: "Sin clave Firecrawl · forfait omitido",
	});
	return unavailableSkiPass(lang);
}

async function scrapeSkiPassLive(
	resort: AlpineResort,
	apiKey: string,
	timeoutMs: number,
	ai?: Ai,
): Promise<{ record: SkiPassCacheRecord | null; status: number; error: string | null }> {
	if (resort.skiPassUrl) {
		const scraped = await scrapeUrlMarkdown(resort.skiPassUrl, apiKey, timeoutMs);
		if (!scraped.ok) {
			return { record: null, status: scraped.status, error: scraped.error };
		}
		let extracted = extractSkiPassPriceFromText(scraped.markdown);
		if (!extracted.price) {
			extracted = await extractSkiPassWithAi(ai, scraped.markdown, resort.name);
		}
		if (extracted.price) {
			return {
				record: {
					pricePerDayEur: extracted.price,
					passName: extracted.name || `${resort.name} ski pass`,
					sourceUrl: resort.skiPassUrl,
					fetchedAt: new Date().toISOString(),
				},
				status: scraped.status,
				error: null,
			};
		}
	}

	const searched = await searchSkiPassHits(
		`${resort.name} ski pass forfait adult 1 day price EUR`,
		apiKey,
		timeoutMs,
	);
	if (!searched.ok) {
		return { record: null, status: searched.status, error: searched.error };
	}
	for (const hit of searched.hits) {
		const snippet = `${hit.highlights} ${hit.description} ${hit.title}`.trim();
		let extracted = extractSkiPassPriceFromText(snippet);
		if (!extracted.price && hit.markdown) {
			extracted = extractSkiPassPriceFromText(hit.markdown);
		}
		if (!extracted.price && hit.markdown) {
			extracted = await extractSkiPassWithAi(ai, hit.markdown, resort.name);
		}
		if (extracted.price) {
			return {
				record: {
					pricePerDayEur: extracted.price,
					passName: extracted.name || `${resort.name} ski pass`,
					sourceUrl: hit.url || resort.skiPassUrl || "",
					fetchedAt: new Date().toISOString(),
				},
				status: searched.status,
				error: null,
			};
		}
	}
	return {
		record: null,
		status: searched.status || 200,
		error: "Could not extract an adult 1-day ski-pass price",
	};
}

interface ResortEventsCacheRecord {
	events: ResortEventExtract[];
	fetchedAt: string;
}

function eventsKvKey(resortId: string): string {
	return `events:v3:${resortId}`;
}

function eventEndedBeforeTrip(
	event: { startDate?: string; endDate?: string },
	tripStart: string,
): boolean {
	return Boolean(event.endDate && event.endDate < tripStart);
}

function withTripDateMatch(
	event: MatchedResortEvent,
	startDate: string,
	endDate: string,
): MatchedResortEvent {
	return {
		...event,
		matchesTripDates: eventOverlapsTripDates(event, startDate, endDate),
	};
}

function eventVisibleForTrip(
	event: { startDate?: string; endDate?: string },
	startDate: string,
	endDate: string,
): boolean {
	if (eventEndedBeforeTrip(event, startDate)) return false;
	if (eventOverlapsTripDates(event, startDate, endDate)) return true;
	if (eventIsUpcomingAfterTrip(event, endDate)) return true;
	if (!event.startDate || !event.endDate) return true;
	return false;
}

function mergeEvents(
	curated: MatchedResortEvent[],
	live: MatchedResortEvent[],
): MatchedResortEvent[] {
	const merged: MatchedResortEvent[] = [];
	for (const ev of [...live, ...curated]) {
		if (!merged.some((item) => item.name.toLowerCase() === ev.name.toLowerCase())) {
			merged.push(ev);
		}
	}
	return merged
		.slice()
		.sort((a, b) => Number(Boolean(b.matchesTripDates)) - Number(Boolean(a.matchesTripDates)))
		.slice(0, 4);
}

async function scrapeResortEventsLive(
	resort: AlpineResort,
	apiKey: string,
	timeoutMs: number,
	ai?: Ai,
): Promise<{ record: ResortEventsCacheRecord | null; status: number; error: string | null }> {
	if (!resort.eventsUrl.startsWith("http") || resort.eventsUrl.includes("google.com/search")) {
		return { record: null, status: 0, error: "No official events URL" };
	}
	const scraped = await scrapeUrlMarkdown(resort.eventsUrl, apiKey, timeoutMs);
	if (!scraped.ok) {
		return { record: null, status: scraped.status, error: scraped.error };
	}
	const events = await extractResortEvents({
		ai,
		markdown: scraped.markdown,
		resortName: resort.name,
		sourceUrl: resort.eventsUrl,
	});
	if (events.length === 0) {
		return {
			record: null,
			status: scraped.status,
			error: "Could not extract upcoming resort events",
		};
	}
	return {
		record: { events, fetchedAt: new Date().toISOString() },
		status: scraped.status,
		error: null,
	};
}

export async function fetchResortEvents(params: {
	resort: AlpineResort;
	startDate: string;
	endDate: string;
	lang: "es" | "en";
	apiKey?: string;
	kv?: KVNamespace;
	ctx?: ExecutionContext;
	ai?: Ai;
}): Promise<MatchedResortEvent[]> {
	const { resort, startDate, endDate, lang, apiKey, kv, ctx, ai } = params;
	let record: ResortEventsCacheRecord | null = null;
	if (kv) {
		try {
			const raw = await kv.get(eventsKvKey(resort.id));
			if (raw) record = JSON.parse(raw) as ResortEventsCacheRecord;
		} catch {
			record = null;
		}
	}
	if (!record && apiKey?.trim() && kv && ctx) {
		ctx.waitUntil(
			refreshResortEventsCache({
				resort,
				apiKey: apiKey.trim(),
				kv,
				ai,
			}).then(() => undefined),
		);
	}
	if (!record) return [];
	return sanitizeResortEvents(record.events, resort.eventsUrl)
		.filter((ev) => eventVisibleForTrip(ev, startDate, endDate))
		.map((ev) =>
			withTripDateMatch(
				{
					name: ev.name,
					summary: ev.summary,
					sourceUrl: ev.sourceUrl || resort.eventsUrl,
					datesLabel:
						ev.datesLabel ||
						(lang === "en" ? "See official dates" : "Ver fechas oficiales"),
					startDate: ev.startDate,
					endDate: ev.endDate,
					vibe: ev.vibe,
				},
				startDate,
				endDate,
			),
		);
}

export async function refreshResortEventsCache(params: {
	resort: AlpineResort;
	apiKey?: string;
	kv?: KVNamespace;
	ai?: Ai;
}): Promise<{
	ok: boolean;
	status: number;
	error: string | null;
	count: number;
	events: ResortEventExtract[];
}> {
	const { resort, apiKey, kv, ai } = params;
	if (!apiKey?.trim() || !kv) {
		return {
			ok: false,
			status: 0,
			error: !apiKey?.trim() ? "FIRECRAWL_API_KEY missing" : "KV missing",
			count: 0,
			events: [],
		};
	}
	const live = await scrapeResortEventsLive(
		resort,
		apiKey.trim(),
		FIRECRAWL_TIMEOUT_MS,
		ai,
	);
	if (!live.record) {
		return {
			ok: false,
			status: live.status,
			error: live.error,
			count: 0,
			events: [],
		};
	}
	await kv.put(eventsKvKey(resort.id), JSON.stringify(live.record), {
		expirationTtl: SKIPASS_TTL_SECONDS,
	});
	return {
		ok: true,
		status: live.status,
		error: null,
		count: live.record.events.length,
		events: live.record.events,
	};
}

export async function refreshCatalogEventsCache(params: {
	resorts: AlpineResort[];
	apiKey?: string;
	kv?: KVNamespace;
	ai?: Ai;
}): Promise<{
	ok: boolean;
	warmed: number;
	failed: Array<{ resortId: string; error: string | null }>;
	results: Array<{
		resortId: string;
		ok: boolean;
		count: number;
		error: string | null;
	}>;
}> {
	const { resorts, apiKey, kv, ai } = params;
	const results: Array<{
		resortId: string;
		ok: boolean;
		count: number;
		error: string | null;
	}> = [];
	const failed: Array<{ resortId: string; error: string | null }> = [];
	let warmed = 0;
	for (const resort of resorts) {
		const refreshed = await refreshResortEventsCache({ resort, apiKey, kv, ai });
		results.push({
			resortId: resort.id,
			ok: refreshed.ok,
			count: refreshed.count,
			error: refreshed.error,
		});
		if (refreshed.ok) warmed += 1;
		else failed.push({ resortId: resort.id, error: refreshed.error });
	}
	return { ok: failed.length === 0, warmed, failed, results };
}

export async function refreshSkiPassCache(params: {
	resort: AlpineResort;
	apiKey?: string;
	kv?: KVNamespace;
	ai?: Ai;
}): Promise<FirecrawlRefreshResult> {
	const { resort, apiKey, kv, ai } = params;
	if (!apiKey?.trim() || !kv) {
		return {
			ok: false,
			status: 0,
			error: !apiKey?.trim() ? "FIRECRAWL_API_KEY missing" : "KV missing",
			quote: unavailableSkiPass("en"),
		};
	}
	const live = await scrapeSkiPassLive(resort, apiKey.trim(), FIRECRAWL_TIMEOUT_MS, ai);
	if (!live.record) {
		return {
			ok: false,
			status: live.status,
			error: live.error,
			quote: unavailableSkiPass("en"),
		};
	}
	await kv.put(skipassKvKey(resort.id), JSON.stringify(live.record), {
		expirationTtl: SKIPASS_TTL_SECONDS,
	});
	const events = await refreshResortEventsCache({ resort, apiKey, kv, ai });
	return {
		ok: true,
		status: live.status,
		error: null,
		quote: skiPassFromRecord(live.record, false, "en"),
		events,
	};
}

export async function refreshCatalogFirecrawlCache(params: {
	resorts: AlpineResort[];
	apiKey?: string;
	kv?: KVNamespace;
	ai?: Ai;
}): Promise<{
	ok: boolean;
	status: number;
	error: string | null;
	warmed: number;
	failed: Array<{ resortId: string; error: string | null }>;
}> {
	const { resorts, apiKey, kv, ai } = params;
	if (!apiKey?.trim() || !kv) {
		return {
			ok: false,
			status: 0,
			error: !apiKey?.trim() ? "FIRECRAWL_API_KEY missing" : "KV missing",
			warmed: 0,
			failed: [],
		};
	}
	const urls = Array.from(
		new Set(
			resorts.flatMap((resort) =>
				[resort.skiPassUrl, resort.eventsUrl].filter((url): url is string => {
					return Boolean(url?.startsWith("http")) && !String(url).includes("google.com/search");
				}),
			),
		),
	);
	const batch = await batchScrapeMarkdown(urls, apiKey.trim(), 45_000);
	const markdownByUrl = new Map(batch.pages.map((page) => [page.url, page.markdown]));
	let warmed = 0;
	const failed: Array<{ resortId: string; error: string | null }> = [];

	for (const resort of resorts) {
		let record: SkiPassCacheRecord | null = null;
		const passMarkdown = resort.skiPassUrl ? markdownByUrl.get(resort.skiPassUrl) : "";
		if (passMarkdown) {
			let extracted = extractSkiPassPriceFromText(passMarkdown);
			if (!extracted.price) {
				extracted = await extractSkiPassWithAi(ai, passMarkdown, resort.name);
			}
			if (extracted.price && resort.skiPassUrl) {
				record = {
					pricePerDayEur: extracted.price,
					passName: extracted.name || `${resort.name} ski pass`,
					sourceUrl: resort.skiPassUrl,
					fetchedAt: new Date().toISOString(),
				};
			}
		}
		if (!record) {
			const live = await scrapeSkiPassLive(resort, apiKey.trim(), FIRECRAWL_TIMEOUT_MS, ai);
			record = live.record;
			if (!record) {
				failed.push({ resortId: resort.id, error: live.error || batch.error });
			}
		}
		if (record) {
			await kv.put(skipassKvKey(resort.id), JSON.stringify(record), {
				expirationTtl: SKIPASS_TTL_SECONDS,
			});
			warmed += 1;
		}

		const eventsMarkdown = markdownByUrl.get(resort.eventsUrl) || "";
		const events = eventsMarkdown
			? await extractResortEvents({
					ai,
					markdown: eventsMarkdown,
					resortName: resort.name,
					sourceUrl: resort.eventsUrl,
				})
			: [];
		if (events.length > 0) {
			await kv.put(
				eventsKvKey(resort.id),
				JSON.stringify({ events, fetchedAt: new Date().toISOString() }),
				{ expirationTtl: SKIPASS_TTL_SECONDS },
			);
		} else {
			await refreshResortEventsCache({ resort, apiKey, kv, ai });
		}
	}

	return {
		ok: failed.length === 0 && (batch.ok || warmed > 0),
		status: batch.status,
		error: failed.length > 0 ? batch.error || "Some resorts failed to refresh" : batch.error,
		warmed,
		failed,
	};
}

export async function buildTripOptionCard(params: {
	resort: AlpineResort;
	origin?: string;
	arrivalAirport?: ArrivalAirport | null;
	startDate: string;
	endDate: string;
	nights: number;
	skiDays: number;
	groupSize: number;
	sessionId: string;
	lang: "es" | "en";
	serpApiKey?: string;
	firecrawlApiKey?: string;
	kv?: KVNamespace;
	ctx?: ExecutionContext;
	ai?: Ai;
	onProgress?: ProgressFn;
}): Promise<TripOptionCard> {
	const {
		resort,
		origin,
		arrivalAirport,
		startDate,
		endDate,
		nights,
		skiDays,
		groupSize,
		sessionId,
		lang,
		serpApiKey,
		firecrawlApiKey,
		kv,
		ctx,
		ai,
		onProgress,
	} = params;
	const originInfo = resolveOriginIata(origin);
	const airport = arrivalAirport ?? resolveArrivalAirport(resort.airportCode);

	const [transfer, rental, snow, stayAndFlights, skiPass, liveEvents] = await Promise.all([
		fetchTransferQuote({
			resort,
			startDate,
			endDate,
			adults: groupSize,
			sessionId,
			arrivalAirport: airport,
			lang,
			ctx,
			onProgress,
		}),
		fetchRentalQuote({
			resort,
			firstSkiDay: startDate,
			skiDays,
			lang,
			ctx,
			onProgress,
		}),
		fetchSnowData({ resort, lang, ctx, onProgress }),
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
		fetchSkiPassPrice({
			resort,
			lang,
			apiKey: firecrawlApiKey,
			kv,
			ctx,
			ai,
			onProgress,
		}),
		fetchResortEvents({
			resort,
			startDate,
			endDate,
			lang,
			apiKey: firecrawlApiKey,
			kv,
			ctx,
			ai,
		}),
	]);

	const matchingEvents = pickMatchingEvents(resort, startDate, endDate, lang).map((ev) =>
		withTripDateMatch(ev, startDate, endDate),
	);
	const mergedEvents = mergeEvents(matchingEvents, liveEvents);
	const pistesVideoId =
		resort.pistesVideoId || extractYoutubeId(resort.pistesVideoUrl) || "";
	const apresSkiVideoId =
		resort.apresSkiVideoId || extractYoutubeId(resort.apresSkiVideoUrl) || "";

	const unavailable = !transfer.live || transfer.totalPriceEur === null;
	const region =
		lang === "en" && resort.region === "Lombardía" ? "Lombardy" : resort.region;

	return {
		resortId: resort.id,
		resortName: resort.name,
		country: resort.country[lang],
		region,
		highlight: resort.highlights[lang],
		photoUrl: resort.photoUrl,
		elevationM: resort.elevationM,
		pisteKm: resort.pisteKm,
		apresSkiSpots: resort.apresSkiSpots,
		matchingEvent: mergedEvents[0] ?? null,
		matchingEvents: mergedEvents,
		pisteMapUrl: resort.pisteMapUrl,
		pistesVideoUrl: pistesVideoId
			? youtubeWatchUrl(pistesVideoId)
			: resort.pistesVideoUrl,
		apresSkiVideoUrl: apresSkiVideoId
			? youtubeWatchUrl(apresSkiVideoId)
			: resort.apresSkiVideoUrl,
		pistesVideoId,
		apresSkiVideoId,
		webcamUrl: resort.webcamUrl,
		eventsUrl: resort.eventsUrl,
		apresSkiScore: resort.apresSki,
		unavailable,
		airportName: airport?.name || resort.airportName,
		airportCode: airport?.iata || resort.airportCode,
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
		skiPass,
		stayAndFlights,
		earlyFlightWarning: computeEarlyFlightWarning(transfer, lang),
	};
}

export async function quoteRouteOnly(params: {
	resort: AlpineResort;
	arrivalAirport?: ArrivalAirport | null;
	startDate: string;
	endDate: string;
	groupSize: number;
	sessionId: string;
	lang: "es" | "en";
	ctx?: ExecutionContext;
}): Promise<{
	transfer: TransferQuote;
	rental: RentalQuote;
	groupSize: number;
}> {
	const skiDays = Math.max(
		1,
		Math.round(
			(Date.parse(`${params.endDate}T12:00:00Z`) -
				Date.parse(`${params.startDate}T12:00:00Z`)) /
				86400000,
		) || 4,
	);
	const [transfer, rental] = await Promise.all([
		fetchTransferQuote({
			resort: params.resort,
			startDate: params.startDate,
			endDate: params.endDate,
			adults: params.groupSize,
			sessionId: params.sessionId,
			arrivalAirport: params.arrivalAirport,
			lang: params.lang,
			ctx: params.ctx,
		}),
		fetchRentalQuote({
			resort: params.resort,
			firstSkiDay: params.startDate,
			skiDays,
			lang: params.lang,
			ctx: params.ctx,
		}),
	]);
	return { transfer, rental, groupSize: params.groupSize };
}

function weekdayLabel(iso: string, lang: "es" | "en"): string {
	try {
		return new Intl.DateTimeFormat(lang === "en" ? "en-GB" : "es-ES", {
			weekday: "long",
			day: "numeric",
			month: "short",
		}).format(new Date(`${iso}T12:00:00Z`));
	} catch {
		return iso;
	}
}

export async function compareTransferDays(params: {
	resort: AlpineResort;
	arrivalAirport?: ArrivalAirport | null;
	startDates: string[];
	nights: number;
	groupSize: number;
	sessionId: string;
	lang: "es" | "en";
	ctx?: ExecutionContext;
	onProgress?: ProgressFn;
}): Promise<DayComparison> {
	const {
		resort,
		arrivalAirport,
		startDates,
		nights,
		groupSize,
		sessionId,
		lang,
		ctx,
		onProgress,
	} = params;

	const quotes = await Promise.all(
		startDates.map(async (startDate) => {
			const end = new Date(`${startDate}T12:00:00Z`);
			end.setUTCDate(end.getUTCDate() + Math.max(2, nights));
			const endDate = end.toISOString().slice(0, 10);
			const transfer = await fetchTransferQuote({
				resort,
				startDate,
				endDate,
				adults: groupSize,
				sessionId,
				arrivalAirport,
				lang,
				ctx,
				onProgress,
			});
			return { startDate, endDate, transfer };
		}),
	);

	const classId =
		quotes.find((q) => q.transfer.live && q.transfer.vehicleTypeId != null)
			?.transfer.vehicleTypeId ?? null;

	const aligned = await Promise.all(
		quotes.map(async (q) => {
			if (
				classId != null &&
				q.transfer.vehicleTypeId != null &&
				q.transfer.vehicleTypeId !== classId
			) {
				const transfer = await fetchTransferQuote({
					resort,
					startDate: q.startDate,
					endDate: q.endDate,
					adults: groupSize,
					sessionId,
					arrivalAirport,
					vehicleTypeId: classId,
					lang,
					ctx,
					onProgress,
				});
				return { ...q, transfer };
			}
			return q;
		}),
	);

	const days: DayQuote[] = aligned.map((q) => ({
		startDate: q.startDate,
		endDate: q.endDate,
		weekdayLabel: weekdayLabel(q.startDate, lang),
		totalPriceEur: q.transfer.totalPriceEur,
		perPersonEur:
			q.transfer.totalPriceEur !== null
				? money(q.transfer.totalPriceEur / Math.max(1, groupSize))
				: null,
		vehicleName: q.transfer.vehicleName,
		vehicleTypeId: q.transfer.vehicleTypeId,
		quoteUrl: q.transfer.quoteUrl,
		bookingUrl: q.transfer.bookingUrl,
		live: q.transfer.live,
		error: q.transfer.live
			? undefined
			: q.transfer.note ||
				(lang === "en" ? "Transfer unavailable" : "Transfer no disponible"),
	}));

	const liveDays = days.filter((d) => d.live && d.totalPriceEur !== null);
	const cheapest = liveDays
		.slice()
		.sort((a, b) => (a.totalPriceEur ?? 99999) - (b.totalPriceEur ?? 99999))[0];
	const expensive = liveDays
		.slice()
		.sort((a, b) => (b.totalPriceEur ?? 0) - (a.totalPriceEur ?? 0))[0];
	const savingsTotal =
		cheapest && expensive && cheapest.totalPriceEur !== null && expensive.totalPriceEur !== null
			? money(expensive.totalPriceEur - cheapest.totalPriceEur)
			: null;

	return {
		resortId: resort.id,
		resortName: resort.name,
		airportCode: arrivalAirport?.iata || resort.airportCode,
		groupSize,
		vehicleClass: cheapest?.vehicleName ?? aligned[0]?.transfer.vehicleName ?? null,
		days,
		cheapestStartDate: cheapest?.startDate ?? null,
		savingsTotalEur: savingsTotal,
		savingsPerPersonEur:
			savingsTotal !== null ? money(savingsTotal / Math.max(1, groupSize)) : null,
		cheapestBookingUrl: cheapest?.bookingUrl ?? null,
		cheapestQuoteUrl: cheapest?.quoteUrl ?? null,
	};
}
