import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
	extractCommonsPhotos,
	hasExcludedFilenameToken,
	hasWinterSkiSignal,
	isValidResortPhoto,
	mediaCacheKey,
	resolveResortMedia,
	scoreWinterSkiPhoto,
} from "./media.ts";
import { RESORTS_CATALOG } from "./resorts.ts";

describe("resort media Wikimedia winter-only filter and KV cache", () => {
	it("builds stable KV cache keys under media:v6:<slug>", () => {
		assert.equal(mediaCacheKey("Val Thorens"), "media:v6:val-thorens");
		assert.equal(mediaCacheKey("Méribel"), "media:v6:meribel");
		assert.equal(mediaCacheKey("Alpe d'Huez"), "media:v6:alpe-d-huez");
	});

	it("rejects summer EXIF dates, archival pre-2000 scans, railways, and portraits even with ski metadata", () => {
		assert.equal(
			isValidResortPhoto({
				url: "https://upload.wikimedia.org/wikipedia/commons/a/ab/Verbier_Ski_Center_2005.jpg",
				title: "File:Verbier Ski Center 2005.jpg",
				metadataText: "Category:Ski resorts in Switzerland",
				dateTimeOriginal: "2005-07-18 14:20:00",
				width: 1280,
				height: 853,
				mime: "image/jpeg",
			}),
			false,
		);
		assert.equal(
			isValidResortPhoto({
				url: "https://upload.wikimedia.org/wikipedia/commons/a/ab/Chamonix_1923_ski.jpg",
				title: "File:Chamonix 1923 ski.jpg",
				metadataText: "Category:Skiing in Chamonix",
				width: 1280,
				height: 853,
				mime: "image/jpeg",
			}),
			false,
		);
		assert.equal(
			isValidResortPhoto({
				url: "https://upload.wikimedia.org/wikipedia/commons/a/ab/Arlbergbahn_km099b_St.Anton.jpg",
				title: "File:Arlbergbahn km099b St.Anton.jpg",
				metadataText: "Category:St. Anton am Arlberg",
				width: 1280,
				height: 853,
				mime: "image/jpeg",
			}),
			false,
		);
		assert.equal(
			isValidResortPhoto({
				url: "https://upload.wikimedia.org/wikipedia/commons/a/ab/Verbier_2024_02_14_piste.jpg",
				title: "File:Verbier 2024 02 14 piste.jpg",
				metadataText: "Category:Verbier",
				dateTimeOriginal: "2024-02-14 11:15:00",
				width: 1280,
				height: 853,
				mime: "image/jpeg",
			}),
			true,
		);
	});

	it("excludes maps, logos, summer lakes, hiking, and urban buildings", () => {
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
			"St_Anton_am_Arlberg_Thöni_Haus-4.jpg",
			"Mayrhofen_Sommer_2022.jpg",
			"Zillertal_alpine_lake_August.jpg",
			"Bergsee_Mayrhofen.jpg",
			"Avoriaz_taxis.jpg",
		]) {
			assert.equal(
				hasExcludedFilenameToken(bad),
				true,
				`Expected ${bad} to be excluded`,
			);
		}
		assert.equal(
			hasExcludedFilenameToken("Val_Thorens_ski_slopes_winter_panorama.jpg"),
			false,
		);
	});

	it("requires positive winter/ski signal and rejects green summer valley photos", () => {
		assert.equal(hasWinterSkiSignal("Mayrhofen_Harakiri_Piste_001.jpg"), true);
		assert.equal(hasWinterSkiSignal("Zillertal_valley_view.jpg"), false);

		assert.equal(
			isValidResortPhoto({
				url: "https://upload.wikimedia.org/wikipedia/commons/a/ab/Zillertal_valley_view.jpg",
				title: "File:Zillertal valley view.jpg",
				metadataText: "Category:Zillertal Alps",
				width: 1600,
				height: 1067,
				mime: "image/jpeg",
			}),
			false,
		);

		assert.equal(
			isValidResortPhoto({
				url: "https://upload.wikimedia.org/wikipedia/commons/a/ab/Mayrhofen_Harakiri_Piste_001.jpg",
				title: "File:Mayrhofen Harakiri Piste 001.jpg",
				metadataText: "Category:Skiing in Mayrhofen",
				width: 1200,
				height: 800,
				mime: "image/jpeg",
			}),
			true,
		);
	});

	it("enforces jpeg/webp, landscape orientation, aspect ratio <= 2.6, and width >= 600", () => {
		assert.equal(
			isValidResortPhoto({
				url: "https://upload.wikimedia.org/wikipedia/commons/a/ab/Chamonix_pistes_winter.jpg",
				width: 1200,
				height: 800,
				mime: "image/jpeg",
			}),
			true,
		);
		assert.equal(
			isValidResortPhoto({
				url: "https://upload.wikimedia.org/wikipedia/commons/a/ab/Chamonix_ski_portrait.jpg",
				width: 800,
				height: 1200,
				mime: "image/jpeg",
			}),
			false,
		);
		assert.equal(
			isValidResortPhoto({
				url: "https://upload.wikimedia.org/wikipedia/commons/a/ab/Ultra_thin_ski_panorama.jpg",
				width: 1280,
				height: 174,
				mime: "image/jpeg",
			}),
			false,
		);
		assert.equal(
			isValidResortPhoto({
				url: "https://upload.wikimedia.org/wikipedia/commons/a/ab/Chamonix_ski_tiny.jpg",
				width: 500,
				height: 300,
				mime: "image/jpeg",
			}),
			false,
		);
		assert.equal(
			isValidResortPhoto({
				url: "https://upload.wikimedia.org/wikipedia/commons/a/ab/Chamonix_ski.png",
				width: 1200,
				height: 800,
				mime: "image/png",
			}),
			false,
		);
	});

	it("ranks winter ski/piste photos above weaker candidates", () => {
		const skiScore = scoreWinterSkiPhoto({
			url: "https://upload.wikimedia.org/a/St_Anton_ski_piste_winter_snow.jpg",
			title: "St Anton ski piste winter snow.jpg",
			width: 1600,
			height: 1067,
		});
		const weakScore = scoreWinterSkiPhoto({
			url: "https://upload.wikimedia.org/b/St_Anton_gondola.jpg",
			title: "St Anton gondola.jpg",
			width: 1600,
			height: 1067,
		});
		assert.ok(skiScore > weakScore);
	});

	it("extracts only winter/ski photos from Wikimedia Commons using categories and extmetadata", () => {
		const photos = extractCommonsPhotos({
			query: {
				pages: {
					"1": {
						title: "File:Mayrhofen alpine view.jpg",
						categories: [{ title: "Category:Lakes in Tyrol" }],
						imageinfo: [
							{
								url: "https://upload.wikimedia.org/a/Mayrhofen_alpine_view.jpg",
								thumburl:
									"https://upload.wikimedia.org/thumb/Mayrhofen_alpine_view.jpg",
								width: 1600,
								height: 1000,
								mime: "image/jpeg",
								extmetadata: {
									ImageDescription: { value: "Green mountain lake in July" },
								},
							},
						],
					},
					"2": {
						title: "File:Mayrhofen Penken.jpg",
						categories: [{ title: "Category:Skiing in Tyrol" }],
						imageinfo: [
							{
								url: "https://upload.wikimedia.org/b/Mayrhofen_Penken.jpg",
								thumburl:
									"https://upload.wikimedia.org/thumb/1000px-Mayrhofen_Penken.jpg",
								width: 2400,
								height: 1600,
								mime: "image/jpeg",
								extmetadata: {
									ImageDescription: { value: "Snowy ski slopes in winter" },
								},
							},
						],
					},
				},
			},
		});
		assert.equal(photos.length, 1);
		assert.equal(
			photos[0]?.url,
			"https://upload.wikimedia.org/thumb/1000px-Mayrhofen_Penken.jpg",
		);
	});

	it("caches resolved photos in KV for 14 days under media:v6:<slug> and serves cache hits", async () => {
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
			if (url.includes("api.openverse.org")) {
				return Response.json({
					results: [
						{
							title: "Chamonix winter snow slopes",
							url: "https://live.staticflickr.com/2717/chamonix_winter_snow.jpg",
							width: 1024,
							height: 768,
							tags: [{ name: "ski" }, { name: "snow" }, { name: "winter" }],
						},
					],
				});
			}
			return Response.json({
				query: {
					pages: {
						"10": {
							title: "File:Chamonix ski slopes winter.jpg",
							imageinfo: [
								{
									url: "https://upload.wikimedia.org/wikipedia/commons/2/22/Chamonix_ski_slopes_winter.jpg",
									thumburl:
										"https://upload.wikimedia.org/wikipedia/commons/thumb/2/22/1000px-Chamonix_ski_slopes_winter.jpg",
									width: 2000,
									height: 1333,
									mime: "image/jpeg",
								},
							],
						},
						"11": {
							title: "File:Chamonix Mont Blanc snow.jpg",
							imageinfo: [
								{
									url: "https://upload.wikimedia.org/wikipedia/commons/3/33/Chamonix_Mont_Blanc_snow.jpg",
									thumburl:
										"https://upload.wikimedia.org/wikipedia/commons/thumb/3/33/1000px-Chamonix_Mont_Blanc_snow.jpg",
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
		assert.equal(store.get("media:v6:chamonix")?.ttl, 14 * 24 * 3600);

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
