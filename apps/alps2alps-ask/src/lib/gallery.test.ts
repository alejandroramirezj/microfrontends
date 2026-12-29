import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { galleryPhotoSet, isGenericStockPhoto } from "./gallery.ts";

describe("resort gallery photo selection", () => {
	it("never fills the gallery with generic Unsplash stock URLs", () => {
		assert.equal(
			isGenericStockPhoto(
				"https://images.unsplash.com/photo-1551524559-8af4e6624178?auto=format&fit=crop&w=1000&q=80",
			),
			true,
		);
		assert.deepEqual(
			galleryPhotoSet(
				[],
				"https://images.unsplash.com/photo-1551524559-8af4e6624178?auto=format&fit=crop&w=1000&q=80",
			),
			[],
		);
	});

	it("returns up to 4 unique real resort photos when provided", () => {
		const real = [
			"https://upload.wikimedia.org/wikipedia/commons/thumb/1/11/Chamonix_1.jpg/1000px-Chamonix_1.jpg",
			"https://upload.wikimedia.org/wikipedia/commons/thumb/2/22/Chamonix_2.jpg/1000px-Chamonix_2.jpg",
			"https://upload.wikimedia.org/wikipedia/commons/thumb/1/11/Chamonix_1.jpg/1000px-Chamonix_1.jpg",
			"https://upload.wikimedia.org/wikipedia/commons/thumb/3/33/Chamonix_3.jpg/1000px-Chamonix_3.jpg",
			"https://upload.wikimedia.org/wikipedia/commons/thumb/4/44/Chamonix_4.jpg/1000px-Chamonix_4.jpg",
			"https://upload.wikimedia.org/wikipedia/commons/thumb/5/55/Chamonix_5.jpg/1000px-Chamonix_5.jpg",
		];
		const out = galleryPhotoSet(real, null);
		assert.equal(out.length, 4);
		assert.equal(new Set(out).size, 4);
	});
});
