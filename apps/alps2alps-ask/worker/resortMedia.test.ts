import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { RESORTS_CATALOG } from "./resorts.ts";
import {
	isAcceptableResortPhoto,
	mediaCacheKey,
	pickUniqueResortPhotos,
	sanitizeMediaSlug,
	verifiedResortVideoId,
} from "./resortMedia.ts";

describe("resort media helpers", () => {
	it("builds a stable KV cache key", () => {
		assert.equal(mediaCacheKey("Val Thorens"), "media:v1:val-thorens");
		assert.equal(sanitizeMediaSlug("../etc"), null);
		assert.equal(sanitizeMediaSlug("chamonix"), "chamonix");
	});

	it("keeps landscape jpeg/webp photos and drops maps, logos and portraits", () => {
		assert.equal(
			isAcceptableResortPhoto({
				title: "File:View of Val Thorens in the morning.jpg",
				mime: "image/jpeg",
				width: 1600,
				height: 1000,
			}),
			true,
		);
		assert.equal(
			isAcceptableResortPhoto({
				title: "File:Val Thorens piste map.jpg",
				mime: "image/jpeg",
				width: 1600,
				height: 1000,
			}),
			false,
		);
		assert.equal(
			isAcceptableResortPhoto({
				title: "File:Val Thorens logo.png",
				mime: "image/png",
				width: 1600,
				height: 1000,
			}),
			false,
		);
		assert.equal(
			isAcceptableResortPhoto({
				title: "File:Portrait of a skier.jpg",
				mime: "image/jpeg",
				width: 800,
				height: 1200,
			}),
			false,
		);
		assert.equal(
			isAcceptableResortPhoto({
				title: "File:Tiny slope.jpg",
				mime: "image/jpeg",
				width: 400,
				height: 300,
			}),
			false,
		);
	});

	it("returns unique photo URLs and never reuses a URL already taken by another resort", () => {
		const photos = pickUniqueResortPhotos(
			[
				{
					title: "File:Val Thorens village.jpg",
					mime: "image/jpeg",
					width: 1800,
					height: 1200,
					url: "https://upload.wikimedia.org/val-thorens-1.jpg",
				},
				{
					title: "File:Val Thorens village.jpg",
					mime: "image/jpeg",
					width: 1200,
					height: 800,
					url: "https://thumb.wikimedia.org/wikipedia/commons/thumb/v/va/val-thorens-1.jpg/1280px-val-thorens-1.jpg",
				},
				{
					title: "File:Generic alpine stock.jpg",
					mime: "image/jpeg",
					width: 1800,
					height: 1200,
					url: "https://images.unsplash.com/photo-shared",
				},
				{
					title: "File:Val Thorens slopes.jpg",
					mime: "image/webp",
					width: 1400,
					height: 900,
					url: "https://upload.wikimedia.org/val-thorens-2.webp",
				},
				{
					title: "File:Val Thorens panorama.jpg",
					mime: "image/jpeg",
					width: 2000,
					height: 1100,
					url: "https://upload.wikimedia.org/val-thorens-3.jpg",
				},
			],
			new Set(["https://images.unsplash.com/photo-shared"]),
			4,
		);
		assert.deepEqual(
			photos.map((photo) => photo.url).sort(),
			[
				"https://upload.wikimedia.org/val-thorens-1.jpg",
				"https://upload.wikimedia.org/val-thorens-2.webp",
				"https://upload.wikimedia.org/val-thorens-3.jpg",
			].sort(),
		);
	});

	it("exposes distinct verified videos and skips resorts without a resort-specific clip", () => {
		const seen = new Set<string>();
		for (const resort of RESORTS_CATALOG) {
			const videoId = verifiedResortVideoId(resort.id);
			if (!videoId) continue;
			assert.equal(seen.has(videoId), false, `repeated video ${videoId}`);
			seen.add(videoId);
		}
		assert.equal(verifiedResortVideoId("val-thorens"), "ZK4USy3-rJo");
		assert.equal(verifiedResortVideoId("alpe-dhuez"), null);
	});
});
