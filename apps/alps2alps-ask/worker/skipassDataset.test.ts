import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
	ESCAPOR_2026_27_DAY_RATES,
	lookupEscaporDayRate,
} from "./skipassDataset.ts";

describe("Escapor 2026/27 ski pass dataset", () => {
	it("covers the 57 ranked stations plus the Morzine France median", () => {
		assert.equal(ESCAPOR_2026_27_DAY_RATES.length, 58);
		assert.equal(lookupEscaporDayRate("avoriaz", "Avoriaz")?.pricePerDayEur, 59);
		assert.equal(lookupEscaporDayRate("cervinia", "Cervinia")?.pricePerDayEur, 64);
		assert.equal(lookupEscaporDayRate("mayrhofen", "Mayrhofen")?.pricePerDayEur, 82);
		assert.equal(lookupEscaporDayRate("morzine", "Morzine")?.pricePerDayEur, 69);
		assert.equal(
			lookupEscaporDayRate("st-anton", "St. Anton am Arlberg")?.pricePerDayEur,
			85,
		);
		assert.equal(lookupEscaporDayRate("verbier", "Verbier")?.pricePerDayEur, 93);
	});

	it("does not invent a day rate for resorts Escapor left unpriced", () => {
		assert.equal(lookupEscaporDayRate("zermatt", "Zermatt"), null);
		assert.equal(lookupEscaporDayRate("laax", "Laax"), null);
	});
});
