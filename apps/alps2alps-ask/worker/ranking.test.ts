import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { TripOptionCard } from "./apis.ts";
import {
	extractSkillLevel,
	livePerPersonTotal,
	nextMissingVariable,
	rankTripOptions,
} from "./ranking.ts";

function stubTrip(
	partial: Partial<TripOptionCard> & Pick<TripOptionCard, "resortId" | "resortName">,
): TripOptionCard {
	return {
		country: "France",
		region: "Alps",
		highlight: "",
		photoUrl: "",
		elevationM: 2000,
		pisteKm: 200,
		apresSkiSpots: [],
		matchingEvent: null,
		matchingEvents: [],
		pisteMapUrl: "",
		pistesVideoUrl: "",
		apresSkiVideoUrl: "",
		pistesVideoId: "",
		apresSkiVideoId: "",
		webcamUrl: "",
		eventsUrl: "",
		apresSkiScore: 2,
		airportName: "Geneva Airport",
		airportCode: "GVA",
		originLabel: "",
		originIata: "",
		startDate: "2027-02-06",
		endDate: "2027-02-09",
		nights: 3,
		skiDays: 3,
		groupSize: 4,
		transfer: {
			live: true,
			totalPriceEur: 400,
			vehicleName: "Van",
			maxPassengers: 8,
			durationMinutes: 80,
			distanceKm: 80,
			returnPickupTime: null,
			quoteUrl: "https://booking.alps2alps.com/",
			bookingUrl: "https://booking.alps2alps.com/",
		},
		rental: {
			live: true,
			pricePerPersonEur: 80,
			inStorePriceEur: 100,
			packName: "ECO SKI - ADULT",
			composition: "Skis + Boots",
			shopCount: 4,
			quoteUrl: "https://ski-rental.alps2alps.com/",
			bookingUrl: "https://ski-rental.alps2alps.com/",
		},
		snow: {
			source: "open-meteo",
			snow7dCm: 8,
			snow14dCm: 12,
			tempMinC: -6,
			tempMaxC: -1,
			summary: "Fresh snowfall forecast",
			forecastLabel: "Next 7 days forecast",
		},
		skiPass: {
			available: true,
			cached: true,
			pricePerDayEur: 60,
			passName: "Day pass",
			sourceUrl: null,
			label: "Ski pass",
		},
		stayAndFlights: {
			source: "estimate",
			flightPerPersonEur: 0,
			hotelTotalPerPersonEur: 0,
			flightsUrl: "",
			hotelsUrl: "",
			label: "",
		},
		flights: {
			available: false,
			cached: false,
			pricePerPersonEur: null,
			priceLevel: null,
			flightsUrl: "",
			label: "",
		},
		earlyFlightWarning: null,
		...partial,
	};
}

describe("live ranking", () => {
	it("moves beginner-friendly Morzine above Chamonix", () => {
		const ranked = rankTripOptions(
			[
				stubTrip({
					resortId: "chamonix",
					resortName: "Chamonix",
					apresSkiScore: 3,
					transfer: {
						live: true,
						totalPriceEur: 360,
						vehicleName: "Van",
						maxPassengers: 8,
						durationMinutes: 75,
						distanceKm: 88,
						returnPickupTime: null,
						quoteUrl: "",
						bookingUrl: "",
					},
				}),
				stubTrip({
					resortId: "morzine",
					resortName: "Morzine",
					apresSkiScore: 2,
					transfer: {
						live: true,
						totalPriceEur: 340,
						vehicleName: "Van",
						maxPassengers: 8,
						durationMinutes: 80,
						distanceKm: 74,
						returnPickupTime: null,
						quoteUrl: "",
						bookingUrl: "",
					},
				}),
			],
			{ skillLevel: "beginner", lang: "en", previousOrder: ["chamonix", "morzine"] },
		);
		assert.equal(ranked[0]?.resortId, "morzine");
		assert.match(ranked[0]?.rankReason ?? "", /beginner|Up/i);
	});

	it("boosts Val Thorens when après-ski and snow are the priority", () => {
		const ranked = rankTripOptions(
			[
				stubTrip({
					resortId: "morzine",
					resortName: "Morzine",
					apresSkiScore: 2,
					snow: {
						source: "open-meteo",
						snow7dCm: 4,
						snow14dCm: 6,
						tempMinC: -4,
						tempMaxC: 0,
						summary: "",
						forecastLabel: "",
					},
				}),
				stubTrip({
					resortId: "val-thorens",
					resortName: "Val Thorens",
					elevationM: 3230,
					apresSkiScore: 3,
					snow: {
						source: "open-meteo",
						snow7dCm: 22,
						snow14dCm: 30,
						tempMinC: -10,
						tempMaxC: -4,
						summary: "",
						forecastLabel: "",
					},
					transfer: {
						live: true,
						totalPriceEur: 520,
						vehicleName: "Van",
						maxPassengers: 8,
						durationMinutes: 185,
						distanceKm: 180,
						returnPickupTime: null,
						quoteUrl: "",
						bookingUrl: "",
					},
				}),
			],
			{ priority: "apres-ski", lang: "en" },
		);
		assert.equal(ranked[0]?.resortId, "val-thorens");
	});

	it("extracts mixed skill from a natural prompt", () => {
		assert.equal(
			extractSkillLevel("5 friends from Malaga Feb 6-9, fun après-ski, 2 beginners"),
			"mixed",
		);
		assert.equal(extractSkillLevel("we are all beginners"), "beginner");
	});

	it("asks only for the next missing ranking variable", () => {
		assert.equal(
			nextMissingVariable({
				groupSize: 5,
				origin: "Malaga",
				startDate: "2027-02-06",
				endDate: "2027-02-09",
			}),
			"skill",
		);
	});

	it("sums live per-person costs without inventing missing legs", () => {
		const total = livePerPersonTotal(
			stubTrip({ resortId: "morzine", resortName: "Morzine" }),
		);
		assert.equal(total, 400 / 4 + 80 + 60 * 3);
	});
});
