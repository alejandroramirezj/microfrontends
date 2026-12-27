import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { freshSnowForecastStat } from "./snowStat.ts";

describe("fresh snow forecast stat", () => {
	it("returns a plain-language English stat with units when snow is forecast", () => {
		assert.equal(
			freshSnowForecastStat(19, "en"),
			"19 cm fresh snow forecast this week",
		);
	});

	it("returns a plain-language Spanish stat with units when snow is forecast", () => {
		assert.equal(
			freshSnowForecastStat(19, "es"),
			"19 cm de nieve fresca previstos esta semana",
		);
	});

	it("omits the stat when the weekly forecast is 0 cm", () => {
		assert.equal(freshSnowForecastStat(0, "en"), null);
		assert.equal(freshSnowForecastStat(0, "es"), null);
	});

	it("omits the stat when snow data is missing", () => {
		assert.equal(freshSnowForecastStat(null, "en"), null);
		assert.equal(freshSnowForecastStat(undefined, "es"), null);
	});
});
