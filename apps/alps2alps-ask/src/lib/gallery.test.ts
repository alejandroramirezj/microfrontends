import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { galleryPhotoSet } from "./gallery.ts";

describe("resort gallery photos", () => {
	it("keeps distinct resort photos and does not pad with shared stock fallbacks", () => {
		const photos = galleryPhotoSet([
			"https://upload.wikimedia.org/val-thorens-1.jpg",
			"https://upload.wikimedia.org/val-thorens-1.jpg",
			"https://upload.wikimedia.org/val-thorens-2.jpg",
			"https://upload.wikimedia.org/val-thorens-3.jpg",
			"https://upload.wikimedia.org/val-thorens-4.jpg",
		]);
		assert.deepEqual(photos, [
			"https://upload.wikimedia.org/val-thorens-1.jpg",
			"https://upload.wikimedia.org/val-thorens-2.jpg",
			"https://upload.wikimedia.org/val-thorens-3.jpg",
			"https://upload.wikimedia.org/val-thorens-4.jpg",
		]);
		assert.equal(
			photos.some((url) => url.includes("unsplash.com")),
			false,
		);
	});
});
