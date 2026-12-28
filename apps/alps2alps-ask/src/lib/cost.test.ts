import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { computeLiveCost, DEFAULT_COST_TOGGLES } from "./cost.ts";
import type { TripOptionCard } from "../types.ts";

const trip = {
	groupSize: 4,
	skiDays: 3,
	transfer: { totalPriceEur: 400 },
	rental: { pricePerPersonEur: 80 },
	skiPass: { available: true, pricePerDayEur: 50 },
	flights: { available: true, pricePerPersonEur: 120 },
} as TripOptionCard;

describe("live cost toggles", () => {
	it("recalculates group and per-person totals instantly", () => {
		const all = computeLiveCost(trip, DEFAULT_COST_TOGGLES);
		assert.equal(all.groupTotalEur, 400 + 320 + 600 + 480);
		assert.equal(all.perPersonEur, 450);

		const noFlights = computeLiveCost(trip, {
			...DEFAULT_COST_TOGGLES,
			flights: false,
		});
		assert.equal(noFlights.groupTotalEur, 1320);
		assert.equal(noFlights.perPersonEur, 330);
	});
});
