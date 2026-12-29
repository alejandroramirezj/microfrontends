const WIKIMEDIA_UA = "Alps2AlpsAsk/1.0 (https://alps2alps.com)";
const MEDIA_TTL_SECONDS = 14 * 24 * 3600;
const MIN_WIDTH = 600;
const MAX_ASPECT_RATIO = 2.6;
const TARGET_PHOTO_COUNT = 4;

const ALLOWED_MIMES = new Set(["image/jpeg", "image/webp"]);

const EXCLUDED_NON_PHOTO_TOKENS = [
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

const EXCLUDED_SUMMER_OR_URBAN_TOKENS = [
	"sommer",
	"summer",
	"herbst",
	"autumn",
	"frühling",
	"fruehling",
	"spring",
	"blumen",
	"flowers",
	"wiese",
	"meadow",
	"wandern",
	"hiking",
	"radweg",
	"bike",
	"cycling",
	"lake",
	"bergsee",
	"stausee",
	"see",
	"river",
	"may",
	"mai",
	"june",
	"juni",
	"juin",
	"july",
	"juli",
	"juillet",
	"august",
	"aout",
	"août",
	"september",
	"septembre",
	"october",
	"oktober",
	"octobre",
	"haus",
	"house",
	"kirche",
	"church",
	"kapelle",
	"chapel",
	"bahnhof",
	"arlbergbahn",
	"bahn_km",
	"eisenbahn",
	"train",
	"locomotive",
	"rathaus",
	"museum",
	"friedhof",
	"cemetery",
	"denkmal",
	"statue",
	"plaque",
	"schild",
	"tafel",
	"achtung",
	"warning",
	"hazard",
	"danger",
	"avalanche",
	"poster",
	"sign",
	"fassade",
	"facade",
	"taxis",
	"strasse",
	"straße",
	"btv1b",
	"bundesarchiv",
	"eth-bib",
	"militaire",
	"postcard",
	"ansichtskarte",
	"eugenie",
	"beatrice",
	"sarah",
	"princess",
	"portrait",
	"pretzel",
	"food",
	"monument",
	"skulptur",
	"sculpture",
] as const;

const TRUE_WINTER_SNOW_TOKENS = [
	"piste",
	"snow",
	"schnee",
	"neige",
	"winter",
	"hiver",
	"skigebiet",
	"skifahren",
	"skiing",
	"skier",
	"skiers",
	"glacier",
	"gletscher",
	"powder",
	"snowboard",
	"skilift",
	"ski_slope",
	"ski-slope",
	"ski_run",
	"ski_park",
] as const;

const STRONG_WINTER_SKI_TOKENS = [
	...TRUE_WINTER_SNOW_TOKENS,
	"chairlift",
	"gondola",
	"seilbahn",
	"sesselbahn",
	"télécabine",
	"telecabine",
	"télésiège",
] as const;

const ALPINE_BOOST_TOKENS = [
	"bergbahn",
	"cablecar",
	"lift",
	"panorama",
	"alps",
	"alpen",
	"alpes",
	"gipfel",
	"summit",
	"peak",
	"mont",
] as const;

export interface ResortPhoto {
	url: string;
	title?: string;
	width: number;
	height: number;
	source: "wikipedia" | "wikimedia" | "openverse" | "flickr";
	metadataText?: string;
	capturedMonth?: number | null;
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
	extmetadata?: {
		ImageDescription?: { value?: string };
		Categories?: { value?: string };
		ObjectName?: { value?: string };
		DateTimeOriginal?: { value?: string };
	};
}

interface CommonsPage {
	title?: string;
	categories?: Array<{ title?: string }>;
	imageinfo?: CommonsImageInfo[];
}

interface CommonsResponse {
	query?: {
		pages?: Record<string, CommonsPage>;
	};
}

interface WikipediaSummaryResponse {
	title?: string;
	description?: string;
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
	return `media:v6:${slugifyMediaKey(slug) || "resort"}`;
}

export function extractCaptureDate(
	dateTimeOriginal?: string,
	titleOrUrl?: string,
): { year: number; month: number } | null {
	const sources = [dateTimeOriginal || "", titleOrUrl || ""];
	for (const raw of sources) {
		const m = raw.match(/\b((?:18|19|20)\d{2})[-:_](0[1-9]|1[0-2])\b/);
		if (m) {
			return { year: Number(m[1]), month: Number(m[2]) };
		}
	}
	return null;
}

export function isSummerOrArchivalDate(
	dateTimeOriginal?: string,
	titleOrUrl?: string,
): boolean {
	const dt = extractCaptureDate(dateTimeOriginal, titleOrUrl);
	if (dt) {
		if (dt.year < 2000) return true;
		if (dt.month >= 5 && dt.month <= 10) return true;
	}
	// Reject bare archival 18xx / 1900-1989 years in filenames (e.g. "Chamonix_1923")
	if (titleOrUrl && /(?:^|[^0-9])(18\d{2}|19[0-8]\d)(?:[^0-9]|$)/.test(titleOrUrl)) {
		return true;
	}
	return false;
}

export function isWinterMonth(month?: number | null): boolean {
	if (!month) return false;
	return month === 11 || month === 12 || (month >= 1 && month <= 4);
}

function decodeBaseName(filenameOrUrl: string): string {
	const decoded = (() => {
		try {
			return decodeURIComponent(filenameOrUrl);
		} catch {
			return filenameOrUrl;
		}
	})().toLowerCase();
	return decoded.split("?")[0].split("/").pop() || decoded;
}

function stripHtml(input?: string): string {
	if (!input) return "";
	return input.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}

const EXCLUDED_SUMMER_METADATA_TOKENS = [
	"sommer",
	"summer",
	"herbst",
	"autumn",
	"blumen",
	"flowers",
	"wiese",
	"meadow",
	"wandern",
	"hiking",
	"mountainbike",
	"cycling",
	"lake",
	"lakes",
	"bergsee",
	"stausee",
	"mercedes",
	"sprinter",
	"taxis",
] as const;

export function hasSummerMetadata(text: string): boolean {
	const lower = text.toLowerCase();
	return EXCLUDED_SUMMER_METADATA_TOKENS.some((token) => {
		if (token === "lake" || token === "lakes") {
			return new RegExp(`(^|[^a-z])${token}([^a-z]|$)`).test(lower);
		}
		return lower.includes(token);
	});
}

export function hasExcludedFilenameToken(text: string): boolean {
	const normalized = (() => {
		try {
			return decodeURIComponent(text);
		} catch {
			return text;
		}
	})().toLowerCase();

	const boundaryOnly = new Set([
		"pos",
		"plan",
		"map",
		"haus",
		"house",
		"bike",
		"see",
		"lake",
		"river",
		"spring",
		"may",
		"mai",
		"bus",
		"sign",
		"train",
		"food",
	]);

	for (const token of [
		...EXCLUDED_NON_PHOTO_TOKENS,
		...EXCLUDED_SUMMER_OR_URBAN_TOKENS,
		"bus",
	]) {
		if (boundaryOnly.has(token)) {
			if (
				new RegExp(`(^|[^a-z])${token}([^a-z]|$)`).test(normalized) ||
				normalized.includes(`${token}.`)
			) {
				return true;
			}
			continue;
		}
		if (normalized.includes(token)) return true;
	}
	return false;
}

export function hasWinterSkiSignal(text: string): boolean {
	const lower = (() => {
		try {
			return decodeURIComponent(text);
		} catch {
			return text;
		}
	})().toLowerCase();
	return TRUE_WINTER_SNOW_TOKENS.some((token) => lower.includes(token));
}

export function scoreWinterSkiPhoto(photo: {
	url: string;
	title?: string;
	metadataText?: string;
	width: number;
	height: number;
	source?: "wikipedia" | "wikimedia" | "openverse" | "flickr";
	capturedMonth?: number | null;
}): number {
	const haystack = `${decodeBaseName(photo.url)} ${(photo.title || "").toLowerCase()} ${(photo.metadataText || "").toLowerCase()}`;
	let score = 0;

	if (isWinterMonth(photo.capturedMonth)) {
		score += 12;
	}
	if (photo.source === "flickr") {
		score += 4;
	}
	if (/(harakiri_piste_001|achtung|warning|schild|tafel)/i.test(haystack)) {
		score -= 8;
	}
	for (const token of STRONG_WINTER_SKI_TOKENS) {
		if (haystack.includes(token)) score += 5;
	}
	for (const token of ALPINE_BOOST_TOKENS) {
		if (haystack.includes(token)) score += 2;
	}

	const ratio = photo.height > 0 ? photo.width / photo.height : 0;
	if (ratio >= 1.2 && ratio <= 2.0) score += 2;
	if (photo.width >= 1000) score += 1;

	return score;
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
	metadataText?: string;
	dateTimeOriginal?: string;
	width?: number;
	height?: number;
	mime?: string | null;
	requireWinterSignal?: boolean;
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
	if (width / height > MAX_ASPECT_RATIO) return false;

	const baseName = decodeBaseName(url);
	const fullContext = `${baseName} ${candidate.title || ""} ${candidate.metadataText || ""}`;

	if (isSummerOrArchivalDate(candidate.dateTimeOriginal, `${baseName} ${candidate.title || ""}`)) {
		return false;
	}
	if (hasExcludedFilenameToken(baseName)) return false;
	if (candidate.title && hasExcludedFilenameToken(candidate.title)) return false;
	if (candidate.metadataText && hasSummerMetadata(candidate.metadataText)) {
		return false;
	}

	const dt = extractCaptureDate(candidate.dateTimeOriginal, `${baseName} ${candidate.title || ""}`);
	const confirmedWinterDate = isWinterMonth(dt?.month);
	if (
		candidate.requireWinterSignal !== false &&
		!confirmedWinterDate &&
		!hasWinterSkiSignal(fullContext)
	) {
		return false;
	}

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

		const descriptionOnly = [
			stripHtml(info.extmetadata?.ImageDescription?.value),
			stripHtml(info.extmetadata?.ObjectName?.value),
		]
			.filter(Boolean)
			.join(" ");
		const categoriesForSummerCheck = [
			...(page.categories?.map((c) => c.title || "") ?? []),
			stripHtml(info.extmetadata?.Categories?.value),
		]
			.filter(Boolean)
			.join(" ");
		if (categoriesForSummerCheck && hasSummerMetadata(categoriesForSummerCheck)) {
			continue;
		}

		const dateTimeOriginal = stripHtml(info.extmetadata?.DateTimeOriginal?.value);
		const captured = extractCaptureDate(dateTimeOriginal, `${displayUrl || ""} ${page.title || ""}`);

		if (
			!isValidResortPhoto({
				url: displayUrl,
				title: page.title,
				metadataText: descriptionOnly,
				dateTimeOriginal,
				width: origWidth,
				height: origHeight,
				mime: info.mime,
				requireWinterSignal: true,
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
			metadataText: descriptionOnly,
			capturedMonth: captured?.month ?? null,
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
			metadataText: data.description,
			width,
			height,
			mime: inferMimeFromUrl(orig.source) || inferMimeFromUrl(url),
			requireWinterSignal: true,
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
	const titles = [`${resort} (ski resort)`, resort];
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

async function fetchCommonsCategoryPhotos(
	categoryTitle: string,
	fetchImpl: typeof fetch,
): Promise<ResortPhoto[]> {
	const params = new URLSearchParams({
		action: "query",
		generator: "categorymembers",
		gcmtitle: `Category:${categoryTitle}`,
		gcmtype: "file",
		gcmlimit: "25",
		prop: "imageinfo",
		iiprop: "url|size|mime|extmetadata",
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
		iiprop: "url|size|mime|extmetadata",
		iiurlwidth: "1000",
		format: "json",
		origin: "*",
	});
	const url = `https://commons.wikimedia.org/w/api.php?${params.toString()}`;
	for (let attempt = 0; attempt < 2; attempt++) {
		try {
			const res = await fetchImpl(url, {
				headers: {
					Accept: "application/json",
					"User-Agent": WIKIMEDIA_UA,
				},
			});
			if (!res.ok) return [];
			const json = (await res.json()) as CommonsResponse & {
				error?: { code?: string };
			};
			if (json.error?.code === "cirrussearch-too-busy-error" && attempt === 0) {
				await new Promise((r) => setTimeout(r, 400));
				continue;
			}
			return extractCommonsPhotos(json);
		} catch {
			return [];
		}
	}
	return [];
}

function normalizePhotoDedupeKey(url: string): string {
	const match = url.match(/\/([^/?#]+\.(?:jpe?g|webp))(?:\?|$)/i);
	if (match) {
		return decodeURIComponent(match[1])
			.replace(/^\d+px-/i, "")
			.toLowerCase();
	}
	return url.toLowerCase();
}

interface OpenverseResult {
	url?: string;
	title?: string;
	width?: number;
	height?: number;
	tags?: Array<{ name?: string }>;
}

interface OpenverseResponse {
	results?: OpenverseResult[];
}

async function fetchOpenverseWinterPhotos(
	resort: string,
	fetchImpl: typeof fetch,
): Promise<ResortPhoto[]> {
	const params = new URLSearchParams({
		q: `${resort} ski snow winter`,
		aspect_ratio: "wide",
		page_size: "12",
	});
	try {
		const res = await fetchImpl(
			`https://api.openverse.org/v1/images/?${params.toString()}`,
			{
				headers: {
					Accept: "application/json",
					"User-Agent": WIKIMEDIA_UA,
				},
			},
		);
		if (!res.ok) return [];
		const json = (await res.json()) as OpenverseResponse;
		const out: ResortPhoto[] = [];
		const seen = new Set<string>();
		for (const item of json.results ?? []) {
			const url = item.url?.trim();
			if (!url) continue;
			const tagText = (item.tags ?? []).map((t) => t.name || "").join(" ");
			const meta = `${item.title || ""} ${tagText}`.trim();
			if (
				!isValidResortPhoto({
					url,
					title: item.title,
					metadataText: meta,
					width: item.width,
					height: item.height,
					mime: inferMimeFromUrl(url),
					requireWinterSignal: true,
				})
			) {
				continue;
			}
			const dedupe = url.toLowerCase();
			if (seen.has(dedupe)) continue;
			seen.add(dedupe);
			out.push({
				url,
				title: item.title,
				width: item.width ?? 1000,
				height: item.height ?? 667,
				source: "openverse",
				metadataText: meta,
			});
		}
		return out;
	} catch {
		return [];
	}
}

interface FlickrFeedItem {
	title?: string;
	media?: { m?: string };
	date_taken?: string;
	description?: string;
	tags?: string;
}

interface FlickrFeedResponse {
	items?: FlickrFeedItem[];
}

function flickrTagForResort(resort: string): string {
	return resort
		.normalize("NFD")
		.replace(/[\u0300-\u036f]/g, "")
		.toLowerCase()
		.replace(/\bam\s+arlberg\b/g, "")
		.replace(/[^a-z0-9]/g, "");
}

async function fetchFlickrWinterPhotos(
	resort: string,
	fetchImpl: typeof fetch,
): Promise<ResortPhoto[]> {
	const tag = flickrTagForResort(resort);
	if (!tag) return [];
	const url = `https://www.flickr.com/services/feeds/photos_public.gne?format=json&nojsoncallback=1&tagmode=all&tags=${encodeURIComponent(`${tag},ski,snow`)}`;
	try {
		const res = await fetchImpl(url, {
			headers: {
				Accept: "application/json",
				"User-Agent": WIKIMEDIA_UA,
			},
		});
		if (!res.ok) return [];
		const raw = await res.text();
		const json = JSON.parse(raw.replace(/\\'/g, "'")) as FlickrFeedResponse;
		const out: ResortPhoto[] = [];
		const seen = new Set<string>();

		for (const item of json.items ?? []) {
			const thumb = item.media?.m?.trim();
			if (!thumb) continue;
			const dt = extractCaptureDate(item.date_taken, item.title);
			if (!dt || !isWinterMonth(dt.month) || dt.year < 2005) continue;

			const wMatch = item.description?.match(/width="(\d+)"/i);
			const hMatch = item.description?.match(/height="(\d+)"/i);
			const previewW = wMatch ? Number(wMatch[1]) : 240;
			const previewH = hMatch ? Number(hMatch[1]) : 160;
			if (previewW < previewH || previewW / Math.max(1, previewH) > MAX_ASPECT_RATIO) {
				continue;
			}

			const largeUrl = thumb.replace(/_m\.jpg$/i, "_b.jpg");
			const meta = `${item.title || ""} ${item.tags || ""}`.trim();
			if (
				!isValidResortPhoto({
					url: largeUrl,
					title: item.title,
					metadataText: meta,
					dateTimeOriginal: item.date_taken,
					width: 1024,
					height: Math.round((1024 * previewH) / Math.max(1, previewW)),
					mime: "image/jpeg",
					requireWinterSignal: true,
				})
			) {
				continue;
			}

			const dedupe = largeUrl.toLowerCase();
			if (seen.has(dedupe)) continue;
			seen.add(dedupe);
			out.push({
				url: largeUrl,
				title: item.title?.trim() || `${resort} winter`,
				width: 1024,
				height: Math.round((1024 * previewH) / Math.max(1, previewW)),
				source: "flickr",
				metadataText: meta,
				capturedMonth: dt.month,
			});
		}
		return out;
	} catch {
		return [];
	}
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

	const candidates: ResortPhoto[] = [];
	const seen = new Set<string>();
	const collect = (items: ResortPhoto[]) => {
		for (const item of items) {
			const key = normalizePhotoDedupeKey(item.url);
			if (seen.has(key)) continue;
			seen.add(key);
			candidates.push(item);
		}
	};

	// Query Flickr public feed (tagmode=all <resort>,ski,snow + strict Nov–Apr capture date)
	// in parallel with Wikimedia Commons (winter/ski search + strict EXIF winter filter).
	const [flickrPhotos, skiPhotos] = await Promise.all([
		fetchFlickrWinterPhotos(resort, fetchImpl),
		fetchCommonsSearchPhotos(`${resort} ski snow`, fetchImpl),
	]);

	collect(flickrPhotos);
	collect(skiPhotos);

	if (candidates.length < 3) {
		const catSkiPhotos = await fetchCommonsCategoryPhotos(
			`Skiing in ${resort}`,
			fetchImpl,
		);
		collect(catSkiPhotos);
	}

	if (candidates.length < 3) {
		const fallbackWinter = await fetchCommonsSearchPhotos(
			`${resort} winter`,
			fetchImpl,
		);
		collect(fallbackWinter);
	}

	if (candidates.length < 3) {
		const openversePhotos = await fetchOpenverseWinterPhotos(resort, fetchImpl);
		collect(openversePhotos);
	}

	candidates.sort((a, b) => scoreWinterSkiPhoto(b) - scoreWinterSkiPhoto(a));

	const payload: ResortMediaPayload = {
		slug,
		resort,
		country,
		photos: candidates
			.slice(0, TARGET_PHOTO_COUNT)
			.map(({ metadataText: _meta, capturedMonth: _month, ...rest }) => rest),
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
