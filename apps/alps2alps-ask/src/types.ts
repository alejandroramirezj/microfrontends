export type PlannerIntent = "compare_resorts" | "compare_days" | "group_share";

export type SkillLevel = "beginner" | "intermediate" | "advanced" | "mixed";

export type ApiProvider =
	| "alps2alps_booking"
	| "alps2alps_rental"
	| "snow"
	| "firecrawl_skipass"
	| "flights"
	| "stays";

export type ApiStatus = "running" | "done" | "cached" | "error";

export interface ApiProgressEvent {
	provider: ApiProvider;
	status: ApiStatus;
	latencyMs?: number;
	message: string;
	resortId?: string;
}

export interface TransferQuote {
	live: boolean;
	cached?: boolean;
	totalPriceEur: number | null;
	vehicleName: string | null;
	vehicleTypeId?: number | null;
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
	shopCount?: number | null;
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
	forecastLabel?: string;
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

export interface CostToggles {
	transfer: boolean;
	rental: boolean;
	skiPass: boolean;
}

export interface CatalogResortSummary {
	id: string;
	name: string;
	country: string;
	region: string;
	airportCode: string;
	airportName: string;
	approxTransferMin: number;
	pisteKm: number;
	minElevationM: number;
	maxElevationM: number;
	lifts: number;
	slopes: {
		greenKm: number;
		blueKm: number;
		redKm: number;
		blackKm: number;
	};
	beginnerScore: 1 | 2 | 3;
	apresSkiScore: 1 | 2 | 3;
	apresSkiSpots: string[];
	highlight: string;
}

export interface TripOptionCard {
	resortId: string;
	resortName: string;
	country: string;
	region: string;
	highlight: string;
	photoUrl?: string;
	elevationM?: number;
	minElevationM?: number;
	maxElevationM?: number;
	pisteKm?: number;
	lifts?: number;
	slopes?: {
		greenKm: number;
		blueKm: number;
		redKm: number;
		blackKm: number;
	};
	beginnerScore?: 1 | 2 | 3;
	rank?: number;
	rankReason?: string;
	perPersonTotalEur?: number | null;
	bookingResortId?: number | null;
	rentalResortId?: number | null;
	accommodations?: AccommodationHit[];
	shops?: RentalShopHit[];
	apresSkiSpots?: string[];
	matchingEvent?: {
		name: string;
		summary: string;
		sourceUrl?: string;
		datesLabel?: string;
		startDate?: string;
		endDate?: string;
		vibe?: "party" | "music" | "festival" | "sport";
		matchesTripDates?: boolean;
	} | null;
	matchingEvents?: Array<{
		name: string;
		summary: string;
		sourceUrl?: string;
		datesLabel?: string;
		startDate?: string;
		endDate?: string;
		vibe?: "party" | "music" | "festival" | "sport";
		matchesTripDates?: boolean;
	}>;
	honestTradeoff?: string;
	pisteMapUrl?: string;
	pistesVideoUrl?: string;
	apresSkiVideoUrl?: string;
	pistesVideoId?: string;
	apresSkiVideoId?: string;
	webcamUrl?: string;
	eventsUrl?: string;
	apresSkiScore?: 1 | 2 | 3;
	recommended?: boolean;
	badgeLabel?: string;
	unavailable?: boolean;
	airportName: string;
	airportCode: string;
	lat?: number;
	lon?: number;
	airportLat?: number;
	airportLon?: number;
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
	skiPass?: SkiPassQuote;
	stayAndFlights: StayAndFlightsQuote;
	flights?: FlightsQuote;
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

export interface ChatSharePayload {
	dossierId: string;
	dossierUrl: string;
	quoteUrl: string | null;
	whatsappUrl: string;
}

export interface TripState {
	origin?: string;
	arrivalAirport?: string;
	startDate?: string;
	endDate?: string;
	nights?: number;
	groupSize?: number;
	priority?: "balanced" | "budget" | "short-transfer" | "apres-ski" | "powder";
	skillLevel?: SkillLevel;
	intent?: PlannerIntent;
	namedResorts?: string[];
	lastResortIds?: string[];
}

export interface ChatMessage {
	id: string;
	role: "user" | "assistant";
	content: string;
	trips?: TripOptionCard[];
	dayComparison?: DayComparison | null;
	share?: ChatSharePayload | null;
	quickReplies?: string[];
	progress?: ApiProgressEvent[];
	intent?: PlannerIntent;
	loading?: boolean;
	error?: boolean;
	retryQuery?: string;
}

export interface TripVote {
	name: string;
	choice: string;
	votedAt: string;
}

export interface StoredTripDossier {
	id: string;
	mode: "single" | "compare";
	lang: "es" | "en";
	verdict: string;
	trips: TripOptionCard[];
	createdAt: string;
	lastQuotedAt: string;
	deadlineAt: string;
	votes: TripVote[];
}

export interface ChatApiResponse {
	action: "clarify" | "quote";
	intent?: PlannerIntent;
	message: string;
	recommendedId?: string | null;
	tripState: TripState;
	trips: TripOptionCard[];
	dayComparison?: DayComparison | null;
	share?: ChatSharePayload | null;
	quickReplies: string[];
	sessionId: string;
	error?: string;
}

export interface QuoteApiResponse {
	transfer: TransferQuote;
	rental: RentalQuote;
	groupSize: number;
	error?: string;
}
