const WIKIMEDIA_UA = "Alps2AlpsAsk/1.0 (https://alps2alps.com)";
const MEDIA_TTL_SECONDS = 14 * 24 * 3600;
const MIN_WIDTH = 600;
const TARGET_PHOTO_COUNT = 4;

const ALLOWED_MIMES = new Set(["image/jpeg", "image/webp"]);

const EXCLUDED_FILENAME_TOKENS = [
	"map",
	"logo",
	"coat",
	"arms",
	"flag",
	"blason",
	"wappen",
	"icon",
	"diagram",
	"plan",
	"svg",
	"locator",
	"karte",
	"pos",
	"carte",
] as const;

export interface ResortPhoto {
	url: string;
	title?: string;
	width: number;
	height: number;
	source: "wikipedia" | "wikimedia";
}

export interface ResortMediaPayload {
	slug: string;
	resort: string;
	country: string;
	photos: ResortPhoto[];
	cached: boolean;
}

interface CommonsImageInfo {
	url?: string;
	thumburl?: string;
	width?: number;
	height?: number;
	thumbwidth?: number;
	thumbheight?: number;
	mime?: string;
}

interface CommonsPage {
	title?: string;
	imageinfo?: CommonsImageInfo[];
}

interface CommonsResponse {
	query?: {
		pages?: Record<string, CommonsPage>;
	};
}

interface WikipediaSummaryResponse {
	title?: string;
	originalimage?: {
		source?: string;
		width?: number;
		height?: number;
	};
	thumbnail?: {
		source?: string;
		width?: number;
		height?: number;
	};
}

export function slugifyMediaKey(input: string): string {
	return input
		.normalize("NFD")
		.replace(/[\u0300-\u036f]/g, "")
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/^-+|-+$/g, "")
		.slice(0, 80);
}

export function mediaCacheKey(slug: string): string {
	return `media:v1:${slugifyMediaKey(slug) || "resort"}`;
}

export function hasExcludedFilenameToken(filenameOrUrl: string): boolean {
	const decoded = (() => {
		try {
			return decodeURIComponent(filenameOrUrl);
		} catch {
			return filenameOrUrl;
		}
	})().toLowerCase();

	// Split on non-alphanumeric boundaries AND also check substring for obvious tokens
	const base = decoded.split("/").pop() || decoded;
	return EXCLUDED_FILENAME_TOKENS.some((token) => {
		if (token === "pos" || token === "plan" || token === "map") {
			// Match as token or separated by _, -, ., space, or digits (e.g. map_, _pos, locator_map, piste_plan)
			return new RegExp(`(^|[^a-z])${token}([^a-z]|$)`).test(base) || base.includes(`${token}.`);
		}
		return base.includes(token);
	});
}

export function inferMimeFromUrl(url: string): string | null {
	const clean = url.split("?")[0].toLowerCase();
	if (clean.endsWith(".jpg") || clean.endsWith(".jpeg")) return "image/jpeg";
	if (clean.endsWith(".webp")) return "image/webp";
	if (clean.endsWith(".png")) return "image/png";
	if (clean.endsWith(".svg")) return "image/svg+xml";
	if (clean.endsWith(".gif")) return "image/gif";
	return null;
}

export function isValidResortPhoto(candidate: {
	url?: string;
	title?: string;
	width?: number;
	height?: number;
	mime?: string | null;
}): boolean {
	const url = candidate.url?.trim();
	if (!url || !/^https?:\/\//i.test(url)) return false;

	const mime = (candidate.mime || inferMimeFromUrl(url) || "").toLowerCase();
	if (!ALLOWED_MIMES.has(mime)) return false;

	const width = candidate.width ?? 0;
	const height = candidate.height ?? 0;
	if (!Number.isFinite(width) || !Number.isFinite(height)) return false;
	if (width < MIN_WIDTH || height <= 0) return false;
	if (width < height) return false;

	if (hasExcludedFilenameToken(url)) return false;
	if (candidate.title && hasExcludedFilenameToken(candidate.title)) return false;

	return true;
}

export function extractCommonsPhotos(data: CommonsResponse): ResortPhoto[] {
	const pages = data.query?.pages ? Object.values(data.query.pages) : [];
	const out: ResortPhoto[] = [];
	const seen = new Set<string>();

	for (const page of pages) {
		const info = page.imageinfo?.[0];
		if (!info) continue;
		const displayUrl = info.thumburl || info.url;
		const origWidth = info.width ?? info.thumbwidth ?? 0;
		const origHeight = info.height ?? info.thumbheight ?? 0;

		if (
			!isValidResortPhoto({
				url: displayUrl,
				title: page.title,
				width: origWidth,
				height: origHeight,
				mime: info.mime,
			})
		) {
			continue;
		}
		if (!displayUrl) continue;
		const dedupeKey = (info.url || displayUrl).toLowerCase();
		if (seen.has(dedupeKey)) continue;
		seen.add(dedupeKey);

		out.push({
			url: displayUrl,
			title: page.title?.replace(/^File:/i, ""),
			width: origWidth,
			height: origHeight,
			source: "wikimedia",
		});
	}

	return out;
}

export function extractWikipediaPhoto(
	data: WikipediaSummaryResponse,
): ResortPhoto | null {
	const orig = data.originalimage;
	const thumb = data.thumbnail;
	if (!orig?.source) return null;

	const url =
		thumb?.source && (thumb.width ?? 0) >= MIN_WIDTH
			? thumb.source
			: orig.source;
	const width = orig.width ?? thumb?.width ?? 0;
	const height = orig.height ?? thumb?.height ?? 0;

	if (
		!isValidResortPhoto({
			url,
			title: data.title,
			width,
			height,
			mime: inferMimeFromUrl(orig.source) || inferMimeFromUrl(url),
		})
	) {
		return null;
	}

	return {
		url,
		title: data.title,
		width,
		height,
		source: "wikipedia",
	};
}

async function fetchWikipediaSummaryPhoto(
	resort: string,
	fetchImpl: typeof fetch,
): Promise<ResortPhoto | null> {
	const titles = [resort, `${resort} (ski resort)`];
	for (const title of titles) {
		try {
			const res = await fetchImpl(
				`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title.replace(/\s+/g, "_"))}`,
				{
					headers: {
						Accept: "application/json",
						"User-Agent": WIKIMEDIA_UA,
					},
				},
			);
			if (!res.ok) continue;
			const json = (await res.json()) as WikipediaSummaryResponse;
			const photo = extractWikipediaPhoto(json);
			if (photo) return photo;
		} catch {
			// continue to next candidate
		}
	}
	return null;
}

async function fetchCommonsSearchPhotos(
	query: string,
	fetchImpl: typeof fetch,
): Promise<ResortPhoto[]> {
	const params = new URLSearchParams({
		action: "query",
		generator: "search",
		gsrsearch: query,
		gsrnamespace: "6",
		gsrlimit: "20",
		prop: "imageinfo",
		iiprop: "url|size|mime",
		iiurlwidth: "1000",
		format: "json",
		origin: "*",
	});
	try {
		const res = await fetchImpl(
			`https://commons.wikimedia.org/w/api.php?${params.toString()}`,
			{
				headers: {
					Accept: "application/json",
					"User-Agent": WIKIMEDIA_UA,
				},
			},
		);
		if (!res.ok) return [];
		const json = (await res.json()) as CommonsResponse;
		return extractCommonsPhotos(json);
	} catch {
		return [];
	}
}

function normalizePhotoDedupeKey(url: string): string {
	// Normalize Wikimedia thumb URLs and original URLs to their underlying filename
	const match = url.match(/\/([^/?#]+\.(?:jpe?g|webp))(?:\?|$)/i);
	if (match) {
		return decodeURIComponent(match[1])
			.replace(/^\d+px-/i, "")
			.toLowerCase();
	}
	return url.toLowerCase();
}

export async function resolveResortMedia(params: {
	resort: string;
	country?: string;
	slug?: string;
	kv?: KVNamespace;
	ctx?: ExecutionContext;
	fetchImpl?: typeof fetch;
}): Promise<ResortMediaPayload> {
	const resort = params.resort.trim();
	const country = (params.country || "").trim();
	const slug = slugifyMediaKey(params.slug || resort) || "resort";
	const cacheKey = mediaCacheKey(slug);
	const fetchImpl = params.fetchImpl ?? fetch;

	if (params.kv) {
		try {
			const cachedRaw = await params.kv.get(cacheKey);
			if (cachedRaw) {
				const parsed = JSON.parse(cachedRaw) as Partial<ResortMediaPayload>;
				if (Array.isArray(parsed.photos) && parsed.photos.length > 0) {
					return {
						slug,
						resort: parsed.resort || resort,
						country: parsed.country || country,
						photos: parsed.photos,
						cached: true,
					};
				}
			}
		} catch {
			// ignore corrupt KV entries
		}
	}

	const photos: ResortPhoto[] = [];
	const seen = new Set<string>();
	const addPhotos = (items: ResortPhoto[]) => {
		for (const item of items) {
			if (photos.length >= TARGET_PHOTO_COUNT) break;
			const key = normalizePhotoDedupeKey(item.url);
			if (seen.has(key)) continue;
			seen.add(key);
			photos.push(item);
		}
	};

	// Query Wikipedia summary and primary Wikimedia Commons search in parallel
	const [wikiPhoto, skiPhotos] = await Promise.all([
		fetchWikipediaSummaryPhoto(resort, fetchImpl),
		fetchCommonsSearchPhotos(`${resort} ski`, fetchImpl),
	]);

	if (wikiPhoto) addPhotos([wikiPhoto]);
	addPhotos(skiPhotos);

	// Fallback queries if we still have fewer than 3 distinct photos
	if (photos.length < 3) {
		const alpsPhotos = await fetchCommonsSearchPhotos(
			`${resort} Alps`,
			fetchImpl,
		);
		addPhotos(alpsPhotos);
	}

	if (photos.length < 3 && country) {
		const countryPhotos = await fetchCommonsSearchPhotos(
			`${resort} ${country}`,
			fetchImpl,
		);
		addPhotos(countryPhotos);
	}

	if (photos.length < 3) {
		const plainPhotos = await fetchCommonsSearchPhotos(resort, fetchImpl);
		addPhotos(plainPhotos);
	}

	const payload: ResortMediaPayload = {
		slug,
		resort,
		country,
		photos: photos.slice(0, TARGET_PHOTO_COUNT),
		cached: false,
	};

	if (params.kv && payload.photos.length > 0) {
		const writePromise = params.kv
			.put(cacheKey, JSON.stringify(payload), {
				expirationTtl: MEDIA_TTL_SECONDS,
			})
			.catch(() => undefined);
		if (params.ctx) {
			params.ctx.waitUntil(writePromise);
		} else {
			await writePromise;
		}
	}

	return payload;
}
