import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { countryFlag, formatCountryBadge } from "./country.ts";

describe("country flag helper", () => {
	it("maps alpine countries in Spanish and English to their emoji flags", () => {
		assert.equal(countryFlag("Austria"), "🇦🇹");
		assert.equal(countryFlag("Francia"), "🇫🇷");
		assert.equal(countryFlag("France"), "🇫🇷");
		assert.equal(countryFlag("Suiza"), "🇨🇭");
		assert.equal(countryFlag("Switzerland"), "🇨🇭");
		assert.equal(countryFlag("Italia"), "🇮🇹");
		assert.equal(countryFlag("Italy"), "🇮🇹");
	});

	it("formats flag + country label cleanly", () => {
		assert.equal(formatCountryBadge("Austria"), "🇦🇹 Austria");
		assert.equal(formatCountryBadge("Francia"), "🇫🇷 Francia");
		assert.equal(formatCountryBadge(""), "");
	});
});
