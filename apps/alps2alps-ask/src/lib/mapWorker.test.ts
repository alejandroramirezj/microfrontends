import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
	ensureMaplibreWorkerWith,
	resetMaplibreWorkerCache,
	resolveMaplibreWorkerHref,
} from "./mapWorker.ts";

describe("MapLibre cross-origin worker loader", () => {
	it("resolves worker URL from widget.js and from /assets/ chunks", () => {
		assert.equal(
			resolveMaplibreWorkerHref(
				"https://microfrontends-router.alejandroramirez.workers.dev/alps2alps-ask/widget.js",
			),
			"https://microfrontends-router.alejandroramirez.workers.dev/alps2alps-ask/maplibre-gl-worker.mjs",
		);
		assert.equal(
			resolveMaplibreWorkerHref(
				"http://localhost:8787/assets/index-abc123.js",
			),
			"http://localhost:8787/maplibre-gl-worker.mjs",
		);
	});

	it("fetches worker script with CORS, creates a same-origin Blob URL, and caches it", async () => {
		resetMaplibreWorkerCache();
		let fetchCalls = 0;
		const setCalls: string[] = [];

		const fakeFetch: typeof fetch = async (input, init) => {
			fetchCalls += 1;
			assert.equal(
				String(input),
				"http://localhost:8787/alps2alps-ask/maplibre-gl-worker.mjs",
			);
			assert.equal(init?.mode, "cors");
			return new Response("self.onmessage = () => {};", { status: 200 });
		};

		let blobCount = 0;
		const fakeCreateObjectUrl = (blob: Blob) => {
			blobCount += 1;
			assert.equal(blob.type, "application/javascript");
			return `blob:http://127.0.0.1:4173/worker-${blobCount}`;
		};

		const [first, second] = await Promise.all([
			ensureMaplibreWorkerWith({
				moduleHref: "http://localhost:8787/alps2alps-ask/widget.js",
				setWorkerUrl: (url) => setCalls.push(url),
				fetchImpl: fakeFetch,
				createObjectUrlImpl: fakeCreateObjectUrl,
			}),
			ensureMaplibreWorkerWith({
				moduleHref: "http://localhost:8787/alps2alps-ask/widget.js",
				setWorkerUrl: (url) => setCalls.push(url),
				fetchImpl: fakeFetch,
				createObjectUrlImpl: fakeCreateObjectUrl,
			}),
		]);

		const third = await ensureMaplibreWorkerWith({
			moduleHref: "http://localhost:8787/alps2alps-ask/widget.js",
			setWorkerUrl: (url) => setCalls.push(url),
			fetchImpl: fakeFetch,
			createObjectUrlImpl: fakeCreateObjectUrl,
		});

		assert.equal(fetchCalls, 1);
		assert.equal(blobCount, 1);
		assert.equal(first, "blob:http://127.0.0.1:4173/worker-1");
		assert.equal(second, first);
		assert.equal(third, first);
		assert.ok(setCalls.every((u) => u.startsWith("blob:")));
	});
});
