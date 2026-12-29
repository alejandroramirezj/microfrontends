import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
	buildFallbackRoute,
	curvedArcCoordinates,
	haversineKm,
	isFiniteCoord,
	routeCacheKey,
	sanitizeRouteToken,
} from "./route.ts";

describe("transfer route helpers", () => {
	it("builds a stable KV cache key from airport and resort", () => {
		assert.equal(routeCacheKey("GVA", "Chamonix"), "route:v1:gva:chamonix");
		assert.equal(routeCacheKey(" gva ", "val-thorens"), "route:v1:gva:val-thorens");
	});

	it("rejects unsafe route tokens", () => {
		assert.equal(sanitizeRouteToken("GVA"), "gva");
		assert.equal(sanitizeRouteToken("alpe-dhuez"), "alpe-dhuez");
		assert.equal(sanitizeRouteToken("../etc"), null);
		assert.equal(sanitizeRouteToken(""), null);
	});

	it("computes haversine distance between Geneva and Chamonix", () => {
		const km = haversineKm(46.2381, 6.109, 45.9237, 6.8694);
		assert.ok(km > 60 && km < 90, `unexpected km ${km}`);
	});

	it("builds a curved fallback arc with airport and resort endpoints", () => {
		const coords = curvedArcCoordinates(
			{ lat: 46.2381, lon: 6.109 },
			{ lat: 45.9237, lon: 6.8694 },
			12,
		);
		assert.equal(coords.length, 13);
		assert.deepEqual(coords[0], [6.109, 46.2381]);
		assert.deepEqual(coords[coords.length - 1], [6.8694, 45.9237]);
		const mid = coords[6];
		assert.notEqual(mid[0], (6.109 + 6.8694) / 2);
	});

	it("returns a fallback route using Alps2Alps minutes when provided", () => {
		const route = buildFallbackRoute({
			airport: {
				code: "GVA",
				name: "Geneva Airport",
				lat: 46.2381,
				lon: 6.109,
			},
			resort: {
				id: "chamonix",
				name: "Chamonix",
				lat: 45.9237,
				lon: 6.8694,
			},
			durationMinutes: 75,
			distanceKm: 88,
		});
		assert.equal(route.source, "fallback");
		assert.equal(route.durationMinutes, 75);
		assert.equal(route.distanceKm, 88);
		assert.equal(route.geometry.type, "LineString");
		assert.ok(route.geometry.coordinates.length >= 8);
	});

	it("accepts only finite alpine-range coordinates", () => {
		assert.equal(isFiniteCoord(45.9, 6.87), true);
		assert.equal(isFiniteCoord(0, 0), false);
		assert.equal(isFiniteCoord(Number.NaN, 6), false);
		assert.equal(isFiniteCoord(120, 6), false);
	});
});
