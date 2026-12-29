import {
	type AlpineResort,
	type ArrivalAirport,
	buildGoogleFlightsUrl,
	buildGoogleHotelsUrl,
	extractYoutubeId,
	findCatalogResort,
	makeLiveResort,
	resolveArrivalAirport,
	resolveOriginIata,
	youtubeWatchUrl,
} from "./resorts";
import {
	gatewayAirportCoords,
	liveResortFromCatalogHit,
	matchLiveCatalogResort,
	nearestGatewayAirport,
} from "./catalog.ts";
import { slopeProfileFor } from "./slopes";
import {
	ESCAPOR_SKIPASS_SOURCE_URL,
	lookupEscaporDayRate,
} from "./skipassDataset";
import {
	type ProgressFn,
	emitProgress,
	formatEur,
} from "./progress";

export type SkillLevel = "beginner" | "intermediate" | "advanced" | "mixed";
import {
	FIRECRAWL_TIMEOUT_MS,
	SKIPASS_TTL_SECONDS,
	batchScrapeMarkdown,
	extractSkiPassPriceFromText,
	extractSkiPassWithAi,
	scrapeUrlMarkdown,
	searchSkiPassHits,
} from "./firecrawl";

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
	dataset?: "firecrawl" | "escapor-2026-27";
}

export interface FlightsQuote {
	available: boolean;
	cached: boolean;
	pricePerPersonEur: number | null;
	priceLevel: string | null;
	flightsUrl: string;
	label: string;
}

export interface AccommodationHit {
	id: number;
	name: string;
	address: string;
	latitude?: number;
	longitude?: number;
}

export interface RentalShopHit {
	id: number;
	name: string;
	address: string;
	latitude?: number;
	longitude?: number;
}

export interface TripOptionCard {
	resortId: string;
	resortName: string;
	country: string;
	region: string;
	highlight: string;
	photoUrl: string;
	elevationM: number;
	minElevationM: number;
	maxElevationM: number;
	pisteKm: number;
	lifts: number;
	slopes: {
		greenKm: number;
		blueKm: number;
		redKm: number;
		blackKm: number;
	};
	beginnerScore: 1 | 2 | 3;
	rank?: number;
	rankReason?: string;
	perPersonTotalEur?: number | null;
	bookingResortId: number | null;
	rentalResortId: number | null;
	accommodations: AccommodationHit[];
	shops: RentalShopHit[];
	apresSkiSpots: string[];
	matchingEvent: {
		name: string;
		summary: string;
		sourceUrl?: string;
		datesLabel?: string;
		startDate?: string;
		endDate?: string;
		matchesTripDates?: boolean;
	} | null;
	matchingEvents: Array<{
		name: string;
		summary: string;
		sourceUrl?: string;
		datesLabel?: string;
		startDate?: string;
		endDate?: string;
		matchesTripDates?: boolean;
	}>;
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
	lat: number;
	lon: number;
	airportLat: number;
	airportLon: number;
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
	flights: FlightsQuote;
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
const OPEN_METEO_BASE = "https://api.open-meteo.com/v1/forecast";
const FLIGHTS_TTL_SECONDS = 24 * 3600;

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
	type?: "airport" | "resort",
	kv?: KVNamespace,
): Promise<BookingLocation[]> {
	const params = new URLSearchParams({ q: query });
	if (type) params.set("type", type);
	const url = `${BOOKING_BASE}/locations/search?${params.toString()}`;
	const kvKey = `loc:v1:${type || "any"}:${query.toLowerCase().slice(0, 80)}`;
	if (kv) {
		try {
			const cached = await kv.get(kvKey);
			if (cached) {
				const parsed = JSON.parse(cached) as BookingLocation[];
				if (Array.isArray(parsed)) return parsed;
			}
		} catch {
			// ignore KV read errors
		}
	}
	const { data } = await cachedFetchJson<BookingLocation[]>(
		url,
		86400,
		"a2a-loc-v2",
		ctx,
	);
	const list = Array.isArray(data) ? data : [];
	if (kv && list.length > 0) {
		const write = kv.put(kvKey, JSON.stringify(list), {
			expirationTtl: 7 * 24 * 3600,
		});
		if (ctx) ctx.waitUntil(write);
		else await write.catch(() => {});
	}
	return list;
}

async function resolveBookingCode(
	query: string,
	preferredType: "airport" | "resort",
	ctx?: ExecutionContext,
	kv?: KVNamespace,
): Promise<string | null> {
	const list = await searchBookingLocations(query, ctx, preferredType, kv);
	if (list.length === 0) return null;
	const exact = list.find((item) => item.type === preferredType);
	return (exact ?? list[0])?.code ?? null;
}

export async function resolveArrivalAirportLive(
	input: string | undefined,
	ctx?: ExecutionContext,
): Promise<ArrivalAirport> {
	const resolved = resolveArrivalAirport(input) ?? resolveArrivalAirport("GVA")!;
	const list = await searchBookingLocations(
		resolved.bookingQuery,
		ctx,
		"airport",
	);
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
	kv?: KVNamespace,
	liveCatalog?: Array<{
		id: number;
		name: string;
		country?: string;
		latitude?: number;
		longitude?: number;
	}>,
): Promise<AlpineResort | null> {
	const catalog = findCatalogResort(name);
	if (catalog) {
		return makeLiveResort({
			name: catalog.name,
			country: catalog.country.en,
			lat: catalog.lat,
			lon: catalog.lon,
			airport: airport.iata ? airport : resolveArrivalAirport(catalog.airportCode)!,
		});
	}

	const catalogHit = liveCatalog
		? matchLiveCatalogResort(name, liveCatalog)
		: null;
	if (catalogHit) {
		return liveResortFromCatalogHit({ hit: catalogHit, airport });
	}

	const [bookingHits, rentalHits] = await Promise.all([
		searchBookingLocations(name, ctx, "resort", kv),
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
	let lat = rentalResort?.latitude;
	let lon = rentalResort?.longitude;
	const bookingId = bookingResortIdFromCode(bookingResort?.code);
	if ((lat == null || lon == null) && bookingId) {
		const stays = await fetchAccommodations({
			resortId: bookingId,
			query: "Hotel",
			ctx,
		});
		lat = stays.find((item) => typeof item.latitude === "number")?.latitude ?? lat;
		lon =
			stays.find((item) => typeof item.longitude === "number")?.longitude ?? lon;
	}
	const resolvedAirport = airport.iata
		? airport
		: nearestGatewayAirport(
				lat,
				lon,
				bookingResort?.country || rentalResort?.country,
			);
	return makeLiveResort({
		name: bookingResort?.name || rentalResort?.name || name,
		country: bookingResort?.country || rentalResort?.country,
		lat,
		lon,
		airport: resolvedAirport,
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
	data?: Array<{ id: number; name: string; address?: string }>;
	total?: number;
}

function rentalOfferForSkill(
	offers: NonNullable<RentalOptionsResponse["offers"]>,
	skillLevel?: SkillLevel,
) {
	const adultSki = offers.filter(
		(o) =>
			(o.group || "").toUpperCase() === "SKI" &&
			(o.age_group || "").toLowerCase() === "adult",
	);
	const pool = adultSki.length > 0 ? adultSki : offers;
	const byName = (needle: string) =>
		pool.find((o) => (o.name || "").toUpperCase().includes(needle));
	if (skillLevel === "beginner") return byName("ECO") ?? pool[0];
	if (skillLevel === "advanced") {
		return byName("PERFORMANCE") ?? byName("EXCELLENCE") ?? pool[0];
	}
	if (skillLevel === "mixed") return byName("EVOLUTION") ?? pool[0];
	return byName("EVOLUTION") ?? byName("ECO") ?? pool[0];
}

export async function fetchRentalQuote(params: {
	resort: AlpineResort;
	firstSkiDay: string;
	skiDays: number;
	lang: "es" | "en";
	skillLevel?: SkillLevel;
	ctx?: ExecutionContext;
	onProgress?: ProgressFn;
}): Promise<RentalQuote & { rentalResortId: number | null; shops: RentalShopHit[] }> {
	const { resort, firstSkiDay, skiDays, lang, skillLevel, ctx, onProgress } = params;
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
			rentalResortId: null,
			shops: [],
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
	const adultSki = rentalOfferForSkill(offers, skillLevel) ?? offers[0];
	const shops: RentalShopHit[] = Array.isArray(shopsHit.data?.data)
		? shopsHit.data.data.slice(0, 8).map((shop) => ({
				id: shop.id,
				name: shop.name,
				address: (shop as { address?: string }).address || "",
				latitude: (shop as { latitude?: number }).latitude,
				longitude: (shop as { longitude?: number }).longitude,
			}))
		: [];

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
			rentalResortId: found.id,
			shops,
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
		rentalResortId: found.id,
		shops,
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
	lat?: number;
	lon?: number;
}): Promise<SnowData> {
	const { resort, lang, ctx, onProgress } = params;
	const lat = params.lat ?? resort.lat;
	const lon = params.lon ?? resort.lon;
	const started = Date.now();
	await emitProgress(onProgress, {
		provider: "snow",
		status: "running",
		resortId: resort.id,
		message:
			lang === "en"
				? "Checking snow on Open-Meteo…"
				: "Consultando nieve en Open-Meteo…",
	});

	const meteoUrl = `${OPEN_METEO_BASE}?latitude=${lat}&longitude=${lon}&daily=snowfall_sum,temperature_2m_max,temperature_2m_min&forecast_days=14&timezone=Europe%2FZurich`;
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

function flightsKvKey(
	origin: string,
	dest: string,
	start: string,
	end: string,
): string {
	return `flights:v1:${origin}:${dest}:${start}:${end}`;
}

function emptyFlightsQuote(
	flightsUrl: string,
	lang: "es" | "en",
	label?: string,
): FlightsQuote {
	return {
		available: false,
		cached: false,
		pricePerPersonEur: null,
		priceLevel: null,
		flightsUrl,
		label:
			label ||
			(lang === "en"
				? "Open Google Flights for live fares"
				: "Abre Google Flights para ver tarifas"),
	};
}

export async function fetchFlightsQuote(params: {
	resort: AlpineResort;
	originIata: string;
	startDate: string;
	endDate: string;
	lang: "es" | "en";
	serpApiKey?: string;
	kv?: KVNamespace;
	ctx?: ExecutionContext;
	onProgress?: ProgressFn;
}): Promise<FlightsQuote> {
	const {
		resort,
		originIata,
		startDate,
		endDate,
		lang,
		serpApiKey,
		kv,
		ctx,
		onProgress,
	} = params;
	const dest = resort.airportCode;
	const flightsUrl = originIata
		? buildGoogleFlightsUrl(originIata, dest, startDate, endDate)
		: `https://www.google.com/travel/flights?q=${encodeURIComponent(`Flights to ${dest} on ${startDate} through ${endDate}`)}&curr=EUR`;

	if (!originIata) {
		return emptyFlightsQuote(
			flightsUrl,
			lang,
			lang === "en"
				? "Add an origin city to price return flights"
				: "Añade ciudad de origen para cotizar vuelos",
		);
	}

	await emitProgress(onProgress, {
		provider: "flights",
		status: "running",
		resortId: resort.id,
		message:
			lang === "en"
				? `Checking return flights ${originIata} → ${dest}…`
				: `Consultando vuelos ${originIata} → ${dest}…`,
	});

	const cacheKey = flightsKvKey(originIata, dest, startDate, endDate);
	if (kv) {
		try {
			const cached = await kv.get<FlightsQuote>(cacheKey, { type: "json" });
			if (cached && typeof cached.pricePerPersonEur === "number") {
				await emitProgress(onProgress, {
					provider: "flights",
					status: "cached",
					resortId: resort.id,
					message: `✓ ${formatEur(cached.pricePerPersonEur, lang)}/p (${lang === "en" ? "cache" : "caché"})`,
				});
				return { ...cached, cached: true, flightsUrl };
			}
		} catch {
			// ignore KV read errors
		}
	}

	if (!serpApiKey?.trim()) {
		return emptyFlightsQuote(flightsUrl, lang);
	}

	try {
		const fParams = new URLSearchParams({
			engine: "google_flights",
			departure_id: originIata,
			arrival_id: dest,
			outbound_date: startDate,
			return_date: endDate,
			currency: "EUR",
			hl: "en",
			api_key: serpApiKey.trim(),
		});
		const res = await fetch(`https://serpapi.com/search.json?${fParams.toString()}`, {
			headers: { Accept: "application/json", "User-Agent": "alps2alps-ask/1.0" },
			signal: AbortSignal.timeout(9000),
		});
		if (!res.ok) return emptyFlightsQuote(flightsUrl, lang);
		const data = (await res.json()) as {
			best_flights?: Array<{ price?: number }>;
			other_flights?: Array<{ price?: number }>;
			price_insights?: { price_level?: string; lowest_price?: number };
		};
		const prices = [
			...(data.best_flights ?? []),
			...(data.other_flights ?? []),
		]
			.map((item) => item.price)
			.filter((price): price is number => typeof price === "number");
		const lowest =
			typeof data.price_insights?.lowest_price === "number"
				? data.price_insights.lowest_price
				: prices.length > 0
					? Math.min(...prices)
					: null;
		if (lowest === null) return emptyFlightsQuote(flightsUrl, lang);

		const quote: FlightsQuote = {
			available: true,
			cached: false,
			pricePerPersonEur: Math.round(lowest),
			priceLevel: data.price_insights?.price_level ?? null,
			flightsUrl,
			label:
				lang === "en"
					? "Live Google Flights return fare"
					: "Tarifa real de ida y vuelta en Google Flights",
		};
		if (kv) {
			const write = kv.put(cacheKey, JSON.stringify(quote), {
				expirationTtl: FLIGHTS_TTL_SECONDS,
			});
			if (ctx) ctx.waitUntil(write);
			else await write.catch(() => {});
		}
		await emitProgress(onProgress, {
			provider: "flights",
			status: "done",
			resortId: resort.id,
			message: `✓ ${formatEur(quote.pricePerPersonEur ?? 0, lang)}/p`,
		});
		return quote;
	} catch {
		return emptyFlightsQuote(flightsUrl, lang);
	}
}

async function fetchStayAndFlights(
	resort: AlpineResort,
	originIata: string,
	startDate: string,
	endDate: string,
	_nights: number,
	_adults: number,
	lang: "es" | "en",
	serpApiKey?: string,
	ctx?: ExecutionContext,
	kv?: KVNamespace,
	onProgress?: ProgressFn,
): Promise<{ stayAndFlights: StayAndFlightsQuote; flights: FlightsQuote }> {
	const flights = await fetchFlightsQuote({
		resort,
		originIata,
		startDate,
		endDate,
		lang,
		serpApiKey,
		kv,
		ctx,
		onProgress,
	});
	const hotelsUrl = buildGoogleHotelsUrl(resort.name, startDate, endDate, _adults);
	return {
		flights,
		stayAndFlights: {
			source: flights.available ? "serpapi-live" : "estimate",
			flightPerPersonEur: flights.pricePerPersonEur ?? 0,
			hotelTotalPerPersonEur: 0,
			flightsUrl: flights.flightsUrl,
			hotelsUrl,
			label: flights.label,
		},
	};
}

export function bookingResortIdFromCode(code?: string | null): number | null {
	if (!code) return null;
	const match = code.match(/resort-(\d+)/i);
	if (!match) return null;
	const id = Number.parseInt(match[1], 10);
	return Number.isFinite(id) && id > 0 ? id : null;
}

export async function fetchAccommodations(params: {
	resortId: number;
	query: string;
	ctx?: ExecutionContext;
}): Promise<AccommodationHit[]> {
	const q = params.query.trim().slice(0, 100);
	if (q.length < 2) return [];
	const url = `${BOOKING_BASE}/accommodations?resort_id=${params.resortId}&q=${encodeURIComponent(q)}&limit=8`;
	const { data } = await cachedFetchJson<{
		data?: Array<{
			id: number;
			name: string;
			address?: string;
			latitude?: number;
			longitude?: number;
		}>;
	}>(url, 3600, "a2a-stays-v1", params.ctx);
	return Array.isArray(data?.data)
		? data.data.slice(0, 8).map((item) => ({
				id: item.id,
				name: item.name.trim(),
				address: (item.address || "").trim(),
				latitude: item.latitude,
				longitude: item.longitude,
			}))
		: [];
}

export async function fetchRentalShops(params: {
	rentalResortId: number;
	ctx?: ExecutionContext;
}): Promise<{ total: number; shops: RentalShopHit[] }> {
	const url = `${RENTAL_BASE}/shops?resort_id=${params.rentalResortId}`;
	const { data } = await cachedFetchJson<ShopsResponse>(
		url,
		86400,
		"a2a-rental-shops-v1",
		params.ctx,
	);
	const shops = Array.isArray(data?.data)
		? data.data.slice(0, 8).map((shop) => ({
				id: shop.id,
				name: shop.name,
				address: shop.address || "",
				latitude: (shop as { latitude?: number }).latitude,
				longitude: (shop as { longitude?: number }).longitude,
			}))
		: [];
	return {
		total: typeof data?.total === "number" ? data.total : shops.length,
		shops,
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
		dataset: "firecrawl",
	};
}

function skiPassFromEscapor(
	resort: AlpineResort,
	lang: "es" | "en",
): SkiPassQuote | null {
	const hit = lookupEscaporDayRate(resort.id, resort.name);
	if (!hit) return null;
	return {
		available: true,
		cached: false,
		pricePerDayEur: hit.pricePerDayEur,
		passName: hit.passName,
		sourceUrl: ESCAPOR_SKIPASS_SOURCE_URL,
		label:
			lang === "en"
				? "Ski pass (Escapor 2026/27 day rate)"
				: "Forfait (tarifa diaria Escapor 2026/27)",
		dataset: "escapor-2026-27",
	};
}

export interface FirecrawlRefreshResult {
	ok: boolean;
	status: number;
	error: string | null;
	quote: SkiPassQuote;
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

	const escapor = skiPassFromEscapor(resort, lang);
	if (escapor) {
		await emitProgress(onProgress, {
			provider: "firecrawl_skipass",
			status: "done",
			latencyMs: Date.now() - started,
			resortId: resort.id,
			message: `✓ ${formatEur(escapor.pricePerDayEur ?? 0, lang)}/${lang === "en" ? "day" : "día"} (Escapor 2026/27)`,
		});
		return escapor;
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
					: "No verified 2026/27 ski-pass day rate"
				: apiKey?.trim()
					? "Forfait no cacheado · actualizando en segundo plano"
					: "Sin tarifa verificada de forfait 2026/27",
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

export async function fetchResortEvents(_params: {
	resort: AlpineResort;
	startDate: string;
	endDate: string;
	lang: "es" | "en";
	apiKey?: string;
	kv?: KVNamespace;
	ctx?: ExecutionContext;
	ai?: Ai;
}): Promise<[]> {
	return [];
}

export async function refreshResortEventsCache(_params: {
	resort: AlpineResort;
	apiKey?: string;
	kv?: KVNamespace;
	ai?: Ai;
}): Promise<{
	ok: boolean;
	status: number;
	error: string | null;
	count: number;
	events: [];
}> {
	return {
		ok: true,
		status: 200,
		error: null,
		count: 0,
		events: [],
	};
}

export async function refreshCatalogEventsCache(_params: {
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
	return { ok: true, warmed: 0, failed: [], results: [] };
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
	return {
		ok: true,
		status: live.status,
		error: null,
		quote: skiPassFromRecord(live.record, false, "en"),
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
				[resort.skiPassUrl].filter((url): url is string => {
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
	skillLevel?: SkillLevel;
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
		skillLevel,
		serpApiKey,
		firecrawlApiKey,
		kv,
		ctx,
		ai,
		onProgress,
	} = params;
	const originInfo = resolveOriginIata(origin);
	const airport = arrivalAirport ?? resolveArrivalAirport(resort.airportCode);
	const slopes = slopeProfileFor(resort.id, resort.elevationM, resort.pisteKm);

	const [transfer, rental, skiPass] = await Promise.all([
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
			skillLevel,
			ctx,
			onProgress,
		}),
		fetchSkiPassPrice({
			resort,
			lang,
			apiKey: firecrawlApiKey,
			kv,
			ctx,
			ai,
			onProgress,
		}),
	]);

	const bookingResortId = bookingResortIdFromCode(transfer.toCode);
	const accommodations = bookingResortId
		? await fetchAccommodations({
				resortId: bookingResortId,
				query: "Hotel",
				ctx,
			})
		: [];
	const stayLat = accommodations.find((item) => typeof item.latitude === "number")
		?.latitude;
	const stayLon = accommodations.find((item) => typeof item.longitude === "number")
		?.longitude;
	const shopLat = rental.shops.find((item) => typeof item.latitude === "number")
		?.latitude;
	const shopLon = rental.shops.find((item) => typeof item.longitude === "number")
		?.longitude;
	const snow = await fetchSnowData({
		resort,
		lang,
		ctx,
		onProgress,
		lat: stayLat ?? shopLat,
		lon: stayLon ?? shopLon,
	});
	const flightsBundle = {
		flights: {
			available: false,
			cached: false,
			pricePerPersonEur: null,
			priceLevel: null,
			flightsUrl: "",
			label: "",
		} satisfies FlightsQuote,
		stayAndFlights: {
			source: "estimate" as const,
			flightPerPersonEur: 0,
			hotelTotalPerPersonEur: 0,
			flightsUrl: "",
			hotelsUrl: "",
			label: "",
		},
	};

	const pistesVideoId =
		resort.pistesVideoId || extractYoutubeId(resort.pistesVideoUrl) || "";
	const apresSkiVideoId =
		resort.apresSkiVideoId || extractYoutubeId(resort.apresSkiVideoUrl) || "";

	const unavailable = !transfer.live || transfer.totalPriceEur === null;
	const region =
		lang === "en" && resort.region === "Lombardía" ? "Lombardy" : resort.region;
	const { rentalResortId, shops, ...rentalQuote } = rental;

	return {
		resortId: resort.id,
		resortName: resort.name,
		country: resort.country[lang],
		region,
		highlight: resort.highlights[lang],
		photoUrl: resort.photoUrl,
		elevationM: resort.elevationM,
		minElevationM: slopes.minElevationM,
		maxElevationM: slopes.maxElevationM,
		pisteKm: resort.pisteKm,
		lifts: slopes.lifts,
		slopes: {
			greenKm: slopes.greenKm,
			blueKm: slopes.blueKm,
			redKm: slopes.redKm,
			blackKm: slopes.blackKm,
		},
		beginnerScore: slopes.beginnerScore,
		bookingResortId,
		rentalResortId,
		accommodations,
		shops,
		apresSkiSpots: resort.apresSkiSpots,
		matchingEvent: null,
		matchingEvents: [],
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
		lat: resort.lat,
		lon: resort.lon,
		airportLat:
			gatewayAirportCoords(airport?.iata || resort.airportCode)?.lat ?? 46.2381,
		airportLon:
			gatewayAirportCoords(airport?.iata || resort.airportCode)?.lon ?? 6.109,
		originLabel: originInfo.label,
		originIata: originInfo.iata,
		startDate,
		endDate,
		nights,
		skiDays,
		groupSize,
		transfer,
		rental: rentalQuote,
		snow,
		skiPass,
		stayAndFlights: flightsBundle.stayAndFlights,
		flights: flightsBundle.flights,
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
