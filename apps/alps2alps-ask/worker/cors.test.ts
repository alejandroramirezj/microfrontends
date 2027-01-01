import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { CORS_HEADERS, withCors } from "./cors.ts";

describe("cross-origin asset headers", () => {
	it("exposes wildcard CORS and CORP on every wrapped response", () => {
		assert.equal(CORS_HEADERS["Access-Control-Allow-Origin"], "*");
		assert.equal(CORS_HEADERS["Cross-Origin-Resource-Policy"], "cross-origin");
		const wrapped = withCors(
			new Response("worker", {
				headers: { "Content-Type": "text/javascript" },
			}),
		);
		assert.equal(wrapped.headers.get("Access-Control-Allow-Origin"), "*");
		assert.equal(
			wrapped.headers.get("Cross-Origin-Resource-Policy"),
			"cross-origin",
		);
		assert.equal(wrapped.headers.get("X-Content-Type-Options"), "nosniff");
	});
});
