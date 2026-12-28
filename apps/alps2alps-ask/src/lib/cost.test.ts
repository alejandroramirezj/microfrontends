import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { computeLiveCost, DEFAULT_COST_TOGGLES } from "./cost.ts";
import type { TripOptionCard } from "../types.ts";

const trip = {
	groupSize: 5,
	skiDays: 3,
	transfer: { totalPriceEur: 522.51 },
	rental: { pricePerPersonEur: 68.54 },
	skiPass: { available: true, pricePerDayEur: 50 },
} as TripOptionCard;

describe("live cost toggles", () => {
	it("puts per-person first and splits the private transfer by group size", () => {
		const all = computeLiveCost(trip, DEFAULT_COST_TOGGLES);
		assert.equal(all.transferPerPersonEur, 104.5);
		assert.equal(all.rentalPerPersonEur, 68.54);
		assert.equal(all.skiPassPerPersonEur, 150);
		assert.equal(all.perPersonEur, 323.04);
		assert.equal(all.groupTotalEur, 1615.2);

		const noPass = computeLiveCost(trip, {
			...DEFAULT_COST_TOGGLES,
			skiPass: false,
		});
		assert.equal(noPass.perPersonEur, 173.04);
		assert.equal(noPass.groupTotalEur, 865.2);
	});

	it("skips unavailable ski-pass prices instead of inventing a total", () => {
		const noPassTrip = {
			...trip,
			skiPass: { available: false, pricePerDayEur: null },
		} as TripOptionCard;
		const cost = computeLiveCost(noPassTrip, DEFAULT_COST_TOGGLES);
		assert.equal(cost.skiPassPerPersonEur, null);
		assert.equal(cost.perPersonEur, 173.04);
	});
});
