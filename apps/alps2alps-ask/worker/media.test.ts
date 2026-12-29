import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
	extractCommonsPhotos,
	hasExcludedFilenameToken,
	isValidResortPhoto,
	mediaCacheKey,
	resolveResortMedia,
} from "./media.ts";
import { RESORTS_CATALOG } from "./resorts.ts";

describe("resort media Wikimedia filter and KV cache", () => {
	it("builds stable KV cache keys under media:v1:<slug>", () => {
		assert.equal(mediaCacheKey("Val Thorens"), "media:v1:val-thorens");
		assert.equal(mediaCacheKey("Méribel"), "media:v1:meribel");
		assert.equal(mediaCacheKey("Alpe d'Huez"), "media:v1:alpe-d-huez");
	});

	it("excludes maps, logos, coats of arms, flags, icons, and diagrams", () => {
		for (const bad of [
			"Chamonix_locator_map.jpg",
			"Val_Thorens_logo.jpg",
			"Blason_ville_fr_Chamonix.jpg",
			"Wappen_St_Anton.jpg",
			"Flag_of_Savoie.jpg",
			"Ski_piste_plan_2025.jpg",
			"Karte_Tirol.jpg",
			"Carte_des_pistes.jpg",
			"Coat_of_arms_Zermatt.jpg",
			"Diagram_lift.jpg",
		]) {
			assert.equal(
				hasExcludedFilenameToken(bad),
				true,
				`Expected ${bad} to be excluded`,
			);
		}
		assert.equal(
			hasExcludedFilenameToken("Val_Thorens_ski_slopes_panorama.jpg"),
			false,
		);
	});

	it("enforces jpeg/webp, landscape orientation, and width >= 600", () => {
		assert.equal(
			isValidResortPhoto({
				url: "https://upload.wikimedia.org/wikipedia/commons/a/ab/Chamonix_pistes.jpg",
				width: 1200,
				height: 800,
				mime: "image/jpeg",
			}),
			true,
		);
		assert.equal(
			isValidResortPhoto({
				url: "https://upload.wikimedia.org/wikipedia/commons/a/ab/Chamonix_portrait.jpg",
				width: 800,
				height: 1200,
				mime: "image/jpeg",
			}),
			false,
		);
		assert.equal(
			isValidResortPhoto({
				url: "https://upload.wikimedia.org/wikipedia/commons/a/ab/Chamonix_tiny.jpg",
				width: 500,
				height: 300,
				mime: "image/jpeg",
			}),
			false,
		);
		assert.equal(
			isValidResortPhoto({
				url: "https://upload.wikimedia.org/wikipedia/commons/a/ab/Chamonix.png",
				width: 1200,
				height: 800,
				mime: "image/png",
			}),
			false,
		);
	});

	it("extracts valid landscape photos from Wikimedia Commons responses", () => {
		const photos = extractCommonsPhotos({
			query: {
				pages: {
					"1": {
						title: "File:Val Thorens locator map.jpg",
						imageinfo: [
							{
								url: "https://upload.wikimedia.org/a/Val_Thorens_locator_map.jpg",
								thumburl:
									"https://upload.wikimedia.org/thumb/Val_Thorens_locator_map.jpg",
								width: 1600,
								height: 1000,
								mime: "image/jpeg",
							},
						],
					},
					"2": {
						title: "File:Val Thorens ski area.jpg",
						imageinfo: [
							{
								url: "https://upload.wikimedia.org/b/Val_Thorens_ski_area.jpg",
								thumburl:
									"https://upload.wikimedia.org/thumb/1000px-Val_Thorens_ski_area.jpg",
								width: 2400,
								height: 1600,
								mime: "image/jpeg",
							},
						],
					},
				},
			},
		});
		assert.equal(photos.length, 1);
		assert.equal(
			photos[0]?.url,
			"https://upload.wikimedia.org/thumb/1000px-Val_Thorens_ski_area.jpg",
		);
	});

	it("caches resolved photos in KV for 14 days and serves cache hits", async () => {
		const store = new Map<string, { value: string; ttl?: number }>();
		const fakeKv = {
			async get(key: string) {
				return store.get(key)?.value ?? null;
			},
			async put(
				key: string,
				value: string,
				opts?: { expirationTtl?: number },
			) {
				store.set(key, { value, ttl: opts?.expirationTtl });
			},
		} as unknown as KVNamespace;

		let fetchCount = 0;
		const fakeFetch: typeof fetch = async (input) => {
			fetchCount += 1;
			const url = String(input);
			if (url.includes("en.wikipedia.org")) {
				return Response.json({
					title: "Chamonix",
					originalimage: {
						source:
							"https://upload.wikimedia.org/wikipedia/commons/1/11/Chamonix_valley.jpg",
						width: 1600,
						height: 1000,
					},
				});
			}
			return Response.json({
				query: {
					pages: {
						"10": {
							title: "File:Chamonix ski slopes.jpg",
							imageinfo: [
								{
									url: "https://upload.wikimedia.org/wikipedia/commons/2/22/Chamonix_ski_slopes.jpg",
									thumburl:
										"https://upload.wikimedia.org/wikipedia/commons/thumb/2/22/1000px-Chamonix_ski_slopes.jpg",
									width: 2000,
									height: 1333,
									mime: "image/jpeg",
								},
							],
						},
						"11": {
							title: "File:Chamonix Mont Blanc winter.jpg",
							imageinfo: [
								{
									url: "https://upload.wikimedia.org/wikipedia/commons/3/33/Chamonix_Mont_Blanc_winter.jpg",
									thumburl:
										"https://upload.wikimedia.org/wikipedia/commons/thumb/3/33/1000px-Chamonix_Mont_Blanc_winter.jpg",
									width: 1800,
									height: 1200,
									mime: "image/jpeg",
								},
							],
						},
					},
				},
			});
		};

		const first = await resolveResortMedia({
			resort: "Chamonix",
			country: "France",
			slug: "chamonix",
			kv: fakeKv,
			fetchImpl: fakeFetch,
		});
		assert.equal(first.cached, false);
		assert.equal(first.photos.length, 3);
		assert.equal(store.get("media:v1:chamonix")?.ttl, 14 * 24 * 3600);

		const beforeSecond = fetchCount;
		const second = await resolveResortMedia({
			resort: "Chamonix",
			country: "France",
			slug: "chamonix",
			kv: fakeKv,
			fetchImpl: fakeFetch,
		});
		assert.equal(second.cached, true);
		assert.equal(fetchCount, beforeSecond);
		assert.deepEqual(second.photos, first.photos);
	});

	it("never repeats the same YouTube video ID across different catalog resorts", () => {
		const seen = new Map<string, string>();
		for (const resort of RESORTS_CATALOG) {
			for (const videoId of [resort.pistesVideoId, resort.apresSkiVideoId]) {
				if (!videoId) continue;
				const owner = seen.get(videoId);
				if (owner && owner !== resort.id) {
					assert.fail(
						`Video ID ${videoId} is shared between ${owner} and ${resort.id}`,
					);
				}
				seen.set(videoId, resort.id);
			}
		}
	});
});
