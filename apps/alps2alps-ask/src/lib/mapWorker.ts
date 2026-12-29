let workerReady: Promise<string> | null = null;
let cachedWorkerBlobUrl: string | null = null;

export function resolveMaplibreWorkerHref(moduleHref: string): string {
	const moduleUrl = new URL(moduleHref);
	return moduleUrl.pathname.includes("/assets/")
		? new URL("../maplibre-gl-worker.mjs", moduleUrl).toString()
		: new URL("./maplibre-gl-worker.mjs", moduleUrl).toString();
}

export async function createWorkerBlobUrl(
	workerHref: string,
	fetchImpl: typeof fetch = fetch,
	createObjectUrlImpl: (blob: Blob) => string = URL.createObjectURL,
): Promise<string> {
	const res = await fetchImpl(workerHref, { mode: "cors" });
	if (!res.ok) {
		throw new Error(`Failed to fetch MapLibre worker (${res.status})`);
	}
	const code = await res.text();
	return createObjectUrlImpl(
		new Blob([code], { type: "application/javascript" }),
	);
}

export function resetMaplibreWorkerCache() {
	workerReady = null;
	cachedWorkerBlobUrl = null;
}

export function ensureMaplibreWorkerWith(params: {
	moduleHref: string;
	setWorkerUrl: (url: string) => void;
	fetchImpl?: typeof fetch;
	createObjectUrlImpl?: (blob: Blob) => string;
}): Promise<string> {
	if (cachedWorkerBlobUrl) {
		params.setWorkerUrl(cachedWorkerBlobUrl);
		return Promise.resolve(cachedWorkerBlobUrl);
	}
	if (!workerReady) {
		workerReady = (async () => {
			const workerHref = resolveMaplibreWorkerHref(params.moduleHref);
			const blobUrl = await createWorkerBlobUrl(
				workerHref,
				params.fetchImpl,
				params.createObjectUrlImpl,
			);
			cachedWorkerBlobUrl = blobUrl;
			params.setWorkerUrl(blobUrl);
			return blobUrl;
		})().catch((err) => {
			workerReady = null;
			throw err;
		});
	}
	return workerReady;
}
