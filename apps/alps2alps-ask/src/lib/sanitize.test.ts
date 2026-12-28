import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { stripRawUrls } from "./sanitize.ts";

describe("chat URL sanitizer", () => {
	it("removes raw Alps2Alps booking URLs from assistant text", () => {
		const cleaned = stripRawUrls(
			"I'd start with Morzine. Direct Alps2Alps quote: https://booking.alps2alps.com/booking/quick-search?from=airport-1",
		);
		assert.equal(cleaned.includes("http"), false);
		assert.equal(cleaned.includes("booking.alps2alps.com"), false);
		assert.match(cleaned, /Morzine/);
	});
});
