import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
	extractCountryPreferences,
	extractNamedResortsFromCatalog,
	matchLiveCatalogResort,
	nearestGatewayAirport,
} from "./catalog.ts";

const catalog = [
	{ id: 259, name: "Zermatt", country: "Switzerland", latitude: 46.02, longitude: 7.75 },
	{ id: 12, name: "Avoriaz", country: "France", latitude: 46.19, longitude: 6.77 },
	{ id: 80, name: "Laax", country: "Switzerland", latitude: 46.8, longitude: 9.26 },
	{ id: 2, name: "Alpe d'Huez", country: "France", latitude: 45.09, longitude: 6.06 },
	{ id: 136, name: "Cervinia", country: "Italy", latitude: 45.93, longitude: 7.63 },
];

describe("live Alps2Alps catalog", () => {
	it("matches a named resort outside the old three-resort set", () => {
		assert.equal(matchLiveCatalogResort("Zermatt", catalog)?.id, 259);
		assert.equal(matchLiveCatalogResort("laax", catalog)?.name, "Laax");
	});

	it("extracts any catalog resort named in a free-text query", () => {
		const named = extractNamedResortsFromCatalog(
			"Couple looking for high-altitude snow in Zermatt or Laax",
			catalog,
		);
		assert.ok(named.some((name) => /zermatt/i.test(name)));
		assert.ok(named.some((name) => /laax/i.test(name)));
	});

	it("picks the nearest gateway airport from live coordinates", () => {
		assert.equal(nearestGatewayAirport(46.02, 7.75, "Switzerland").iata, "MXP");
		assert.equal(nearestGatewayAirport(47.13, 10.27, "Austria").iata, "INN");
		assert.equal(nearestGatewayAirport(46.02, 6.12, "France").iata, "GVA");
	});

	it("reads country preference without needing an origin city", () => {
		assert.deepEqual(
			extractCountryPreferences("party trip in Austria"),
			["Austria"],
		);
		assert.ok(
			extractCountryPreferences("luxury Swiss Alps").includes("Switzerland"),
		);
	});
});
