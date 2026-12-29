export interface ResortMediaPhoto {
	url: string;
	title?: string;
	width?: number;
	height?: number;
	source?: "wikipedia" | "wikimedia";
}

export interface ResortMediaApiResponse {
	slug: string;
	resort: string;
	country: string;
	photos: ResortMediaPhoto[];
	cached: boolean;
}

const mediaCache = new Map<string, string[]>();
const inflightRequests = new Map<string, Promise<string[]>>();

export function isGenericStockPhoto(url?: string | null): boolean {
	if (!url) return true;
	return url.includes("images.unsplash.com");
}

export function galleryPhotoSet(
	fetchedPhotos: string[],
	primary?: string | null,
): string[] {
	const realFetched = fetchedPhotos.filter(
		(url): url is string => Boolean(url) && !isGenericStockPhoto(url),
	);
	if (realFetched.length > 0) {
		return Array.from(new Set(realFetched)).slice(0, 4);
	}
	if (primary && !isGenericStockPhoto(primary)) {
		return [primary];
	}
	return [];
}

export function getCachedResortPhotos(slug: string): string[] | undefined {
	return mediaCache.get(slug);
}

export async function fetchResortPhotos(params: {
	apiBaseUrl: string;
	resort: string;
	country?: string;
	slug: string;
}): Promise<string[]> {
	const key = `${params.apiBaseUrl}|${params.slug}`;
	const cached = mediaCache.get(params.slug);
	if (cached && cached.length > 0) return cached;

	const existing = inflightRequests.get(key);
	if (existing) return existing;

	const promise = (async () => {
		const qs = new URLSearchParams({
			resort: params.resort,
			slug: params.slug,
		});
		if (params.country) qs.set("country", params.country);
		const base = params.apiBaseUrl.replace(/\/+$/, "");
		const res = await fetch(`${base}/api/resort-media?${qs.toString()}`);
		if (!res.ok) return [];
		const data = (await res.json()) as ResortMediaApiResponse;
		const urls = Array.isArray(data.photos)
			? data.photos
					.map((photo) => photo.url)
					.filter(
						(url): url is string =>
							typeof url === "string" &&
							url.length > 0 &&
							!isGenericStockPhoto(url),
					)
			: [];
		if (urls.length > 0) {
			mediaCache.set(params.slug, urls);
		}
		return urls;
	})()
		.catch(() => [])
		.finally(() => {
			inflightRequests.delete(key);
		});

	inflightRequests.set(key, promise);
	return promise;
}
