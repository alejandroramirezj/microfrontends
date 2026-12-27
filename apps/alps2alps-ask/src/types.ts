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
	photoUrl?: string;
	elevationM?: number;
	pisteKm?: number;
	apresSkiSpots?: string[];
	matchingEvent?: { name: string; summary: string } | null;
	pisteMapUrl?: string;
	pistesVideoUrl?: string;
	apresSkiVideoUrl?: string;
	apresSkiScore?: 1 | 2 | 3;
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

export interface TripState {
	origin?: string;
	startDate?: string;
	endDate?: string;
	nights?: number;
	groupSize?: number;
	priority?: "balanced" | "budget" | "short-transfer" | "apres-ski" | "powder";
	lastResortIds?: string[];
}

export interface ChatMessage {
	id: string;
	role: "user" | "assistant";
	content: string;
	trips?: TripOptionCard[];
	quickReplies?: string[];
	loading?: boolean;
	error?: boolean;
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
	message: string;
	recommendedId?: string | null;
	tripState: TripState;
	trips: TripOptionCard[];
	quickReplies: string[];
	sessionId: string;
	error?: string;
}
