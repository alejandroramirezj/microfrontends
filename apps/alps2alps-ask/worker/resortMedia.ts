import { findCatalogResort, slugifyResortId } from "./resorts.ts";

export interface ResortPhotoCandidate {
	title: string;
	mime: string;
	width: number;
	height: number;
	url: string;
}

export interface ResortMediaPhoto {
	url: string;
	width: number;
	height: number;
	title: string;
}

export interface ResortMediaPayload {
	slug: string;
	resort: string;
	country: string;
	photos: ResortMediaPhoto[];
	videoId: string | null;
	webcamUrl: string;
	cached: boolean;
}

const MEDIA_TTL_SECONDS = 14 * 24 * 3600;
const WIKI_UA =
	"Alps2AlpsAsk/1.0 (https://alerami.com; resort gallery; contact: alerami.com)";
const EXCLUDE_FILENAME =
	/(map|logo|coat|arms|flag|blason|wappen|icon|diagram|plan|svg|locator|karte|pos|carte)/i;

const WIKI_TITLES: Record<string, string> = {
	"val-thorens": "Val Thorens",
	chamonix: "Chamonix",
	morzine: "Morzine",
	avoriaz: "Avoriaz",
	tignes: "Tignes",
	"les-deux-alpes": "Les Deux Alpes",
	"st-anton": "St. Anton am Arlberg",
	mayrhofen: "Mayrhofen",
	livigno: "Livigno",
	"alpe-dhuez": "Alpe d'Huez",
	meribel: "Méribel",
	courchevel: "Courchevel",
	"la-plagne": "La Plagne",
	"les-arcs": "Les Arcs (Savoie)",
	zermatt: "Zermatt",
	verbier: "Verbier",
	ischgl: "Ischgl",
	kitzbuhel: "Kitzbühel",
	cervinia: "Breuil-Cervinia",
	cortina: "Cortina d'Ampezzo",
};

const VERIFIED_VIDEOS: Record<string, string> = {
	"val-thorens": "ZK4USy3-rJo",
	chamonix: "vwKPzud1vHg",
	morzine: "CY8k9Z_F4bU",
	avoriaz: "cOOMUPFftas",
	tignes: "D5bpJ7SRF5Q",
	"les-deux-alpes": "EkRWtDNEDx0",
	"st-anton": "85zT812Qojo",
	mayrhofen: "xBMkXkP162w",
	livigno: "vpPrFoQoYrk",
};

export function sanitizeMediaSlug(input: string): string | null {
	const raw = input.trim();
	if (!raw || raw.includes("..") || /[\\/]/.test(raw)) return null;
	const slug = slugifyResortId(raw);
	if (!slug || slug.length > 80) return null;
	if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) return null;
	return slug;
}

export function mediaCacheKey(slugOrName: string): string {
	const slug = sanitizeMediaSlug(slugOrName) || "resort";
	return `media:v1:${slug}`;
}

export function verifiedResortVideoId(resortId: string): string | null {
	return VERIFIED_VIDEOS[resortId] ?? null;
}

function filenameOf(title: string): string {
	return title.replace(/^File:/i, "").trim();
}

export function isAcceptableResortPhoto(candidate: {
	title: string;
	mime: string;
	width: number;
	height: number;
}): boolean {
	const mime = candidate.mime.toLowerCase();
	if (mime !== "image/jpeg" && mime !== "image/webp") return false;
	if (!Number.isFinite(candidate.width) || !Number.isFinite(candidate.height)) {
		return false;
	}
	if (candidate.width < 600) return false;
	if (candidate.width < candidate.height) return false;
	return !EXCLUDE_FILENAME.test(filenameOf(candidate.title));
}

function cleanWikiUrl(url: string): string {
	try {
		const parsed = new URL(url);
		parsed.search = "";
		return parsed.toString();
	} catch {
		return url;
	}
}

function photoIdentity(url: string, title: string): string {
	try {
		const file = decodeURIComponent(new URL(url).pathname.split("/").pop() || "");
		return file.replace(/^\d+px-/i, "").toLowerCase() || title.toLowerCase();
	} catch {
		return title.toLowerCase();
	}
}

function photoScore(candidate: ResortPhotoCandidate, resortName: string): number {
	const title = filenameOf(candidate.title).toLowerCase();
	const tokens = resortName
		.toLowerCase()
		.normalize("NFD")
		.replace(/[\u0300-\u036f]/g, "")
		.split(/[^a-z0-9]+/)
		.filter((token) => token.length >= 4);
	let score = 0;
	if (tokens.some((token) => title.includes(token))) score += 6;
	if (/(ski|skiing|snow|piste|winter|neige|slope|snowboard|glacier|groomer)/.test(title)) {
		score += 8;
	}
	if (/(barrage|dam|bus|parking|station|cemetery|friedhof|chapel|kapelle|church|kirche|schule|school)/.test(title)) {
		score -= 8;
	}
	if (candidate.width >= 1200) score += 1;
	return score;
}

export function pickUniqueResortPhotos(
	candidates: ResortPhotoCandidate[],
	blockedUrls: Set<string> = new Set(),
	limit = 4,
	resortName = "",
): ResortMediaPhoto[] {
	const ranked = [...candidates].sort(
		(a, b) => photoScore(b, resortName) - photoScore(a, resortName),
	);
	const photos: ResortMediaPhoto[] = [];
	const seen = new Set<string>(blockedUrls);
	for (const candidate of ranked) {
		if (!isAcceptableResortPhoto(candidate)) continue;
		const url = cleanWikiUrl(candidate.url);
		const identity = photoIdentity(url, candidate.title);
		if (!url || seen.has(url) || seen.has(identity)) continue;
		seen.add(url);
		seen.add(identity);
		photos.push({
			url,
			width: candidate.width,
			height: candidate.height,
			title: filenameOf(candidate.title),
		});
		if (photos.length >= limit) break;
	}
	return photos;
}

async function wikiFetch(url: string): Promise<unknown> {
	let lastError: unknown;
	for (let attempt = 0; attempt < 3; attempt++) {
		try {
			const res = await fetch(url, {
				headers: {
					"User-Agent": WIKI_UA,
					Accept: "application/json",
					"Api-User-Agent": WIKI_UA,
				},
			});
			if (res.status === 429 || res.status >= 500) {
				throw new Error(`wiki ${res.status} for ${url}`);
			}
			if (!res.ok) {
				throw new Error(`wiki ${res.status} for ${url}`);
			}
			return await res.json();
		} catch (err) {
			lastError = err;
			await new Promise((resolve) => setTimeout(resolve, 250 * (attempt + 1)));
		}
	}
	throw lastError instanceof Error ? lastError : new Error(String(lastError));
}

function candidateFromImageInfo(
	title: string,
	info: {
		mime?: string;
		width?: number;
		height?: number;
		thumburl?: string;
		thumbwidth?: number;
		thumbheight?: number;
		url?: string;
	},
): ResortPhotoCandidate | null {
	const mime = info.mime || "";
	const width = info.thumbwidth || info.width || 0;
	const height = info.thumbheight || info.height || 0;
	const url = info.thumburl || info.url || "";
	if (!url) return null;
	return { title, mime, width, height, url };
}

async function wikipediaSummaryPhoto(
	title: string,
): Promise<ResortPhotoCandidate | null> {
	const data = (await wikiFetch(
		`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}`,
	)) as {
		originalimage?: { source?: string; width?: number; height?: number };
		thumbnail?: { source?: string; width?: number; height?: number };
		title?: string;
	};
	const image = data.originalimage || data.thumbnail;
	if (!image?.source) return null;
	const source = image.source;
	const lower = source.toLowerCase();
	if (lower.includes(".svg") || lower.includes(".png") || lower.includes(".gif")) {
		return null;
	}
	const mime = lower.includes(".webp") ? "image/webp" : "image/jpeg";
	return {
		title: `File:${data.title || title}.jpg`,
		mime,
		width: image.width || 0,
		height: image.height || 0,
		url: source,
	};
}

async function wikipediaPageImages(
	title: string,
): Promise<ResortPhotoCandidate[]> {
	const params = new URLSearchParams({
		action: "query",
		titles: title,
		prop: "pageimages",
		piprop: "thumbnail|name|original",
		pithumbsize: "1200",
		format: "json",
		origin: "*",
	});
	const data = (await wikiFetch(
		`https://en.wikipedia.org/w/api.php?${params.toString()}`,
	)) as {
		query?: {
			pages?: Record<
				string,
				{
					title?: string;
					thumbnail?: { source?: string; width?: number; height?: number };
					original?: { source?: string; width?: number; height?: number };
					pageimage?: string;
				}
			>;
		};
	};
	const pages = Object.values(data.query?.pages || {});
	const out: ResortPhotoCandidate[] = [];
	for (const page of pages) {
		const image = page.original || page.thumbnail;
		if (!image?.source) continue;
		const name = page.pageimage || `${page.title || title}.jpg`;
		const lowerName = name.toLowerCase();
		if (
			lowerName.endsWith(".svg") ||
			lowerName.endsWith(".png") ||
			lowerName.endsWith(".gif")
		) {
			continue;
		}
		const mime = lowerName.endsWith(".webp") ? "image/webp" : "image/jpeg";
		out.push({
			title: `File:${name}`,
			mime,
			width: image.width || 0,
			height: image.height || 0,
			url: image.source,
		});
	}
	return out;
}

async function commonsSearch(query: string): Promise<ResortPhotoCandidate[]> {
	const params = new URLSearchParams({
		action: "query",
		generator: "search",
		gsrsearch: query,
		gsrnamespace: "6",
		gsrlimit: "20",
		prop: "imageinfo",
		iiprop: "url|size|mime",
		iiurlwidth: "1200",
		format: "json",
		origin: "*",
	});
	const data = (await wikiFetch(
		`https://commons.wikimedia.org/w/api.php?${params.toString()}`,
	)) as {
		query?: {
			pages?: Record<
				string,
				{
					title?: string;
					imageinfo?: Array<{
						mime?: string;
						width?: number;
						height?: number;
						thumburl?: string;
						thumbwidth?: number;
						thumbheight?: number;
						url?: string;
					}>;
				}
			>;
		};
	};
	const pages = Object.values(data.query?.pages || {});
	const out: ResortPhotoCandidate[] = [];
	for (const page of pages) {
		const info = page.imageinfo?.[0];
		if (!info || !page.title) continue;
		const candidate = candidateFromImageInfo(page.title, info);
		if (candidate) out.push(candidate);
	}
	return out;
}

function wikiTitleFor(resortName: string, slug: string): string {
	return WIKI_TITLES[slug] || resortName;
}

export async function resolveResortMedia(opts: {
	resort: string;
	country?: string;
	slug?: string;
	kv?: KVNamespace;
	ctx?: ExecutionContext;
}): Promise<ResortMediaPayload | null> {
	const catalog =
		(opts.slug ? findCatalogResort(opts.slug) : null) ||
		(opts.resort ? findCatalogResort(opts.resort) : null);
	const resortName = catalog?.name || opts.resort.trim();
	if (!resortName) return null;
	const slug =
		sanitizeMediaSlug(opts.slug || "") ||
		sanitizeMediaSlug(catalog?.id || "") ||
		sanitizeMediaSlug(resortName);
	if (!slug) return null;
	const country =
		opts.country?.trim() ||
		catalog?.country.en ||
		catalog?.country.es ||
		"";
	const cacheKey = mediaCacheKey(slug);

	if (opts.kv) {
		try {
			const cached = await opts.kv.get(cacheKey);
			if (cached) {
				const parsed = JSON.parse(cached) as ResortMediaPayload;
				if (Array.isArray(parsed.photos) && parsed.photos.length >= 3) {
					return { ...parsed, cached: true };
				}
			}
		} catch (err) {
			console.log(
				JSON.stringify({
					event: "resort_media_kv_get_failed",
					slug,
					error: err instanceof Error ? err.message : String(err),
				}),
			);
		}
	}

	const title = wikiTitleFor(resortName, slug);
	const queries = [
		`${title} skiing`,
		`${title} ski resort`,
		`${title} snow`,
		`${title} winter`,
		`${title} ski`,
		`${title} Alps`,
		country ? `${title} ${country}` : "",
		title,
	].filter(Boolean);

	const candidates: ResortPhotoCandidate[] = [];
	try {
		const summary = await wikipediaSummaryPhoto(title);
		if (summary) candidates.push(summary);
	} catch (err) {
		console.log(
			JSON.stringify({
				event: "resort_media_summary_failed",
				slug,
				error: err instanceof Error ? err.message : String(err),
			}),
		);
	}
	try {
		candidates.push(...(await wikipediaPageImages(title)));
	} catch (err) {
		console.log(
			JSON.stringify({
				event: "resort_media_pageimages_failed",
				slug,
				error: err instanceof Error ? err.message : String(err),
			}),
		);
	}
	for (const query of queries) {
		try {
			candidates.push(...(await commonsSearch(query)));
		} catch (err) {
			console.log(
				JSON.stringify({
					event: "resort_media_commons_failed",
					slug,
					query,
					error: err instanceof Error ? err.message : String(err),
				}),
			);
		}
		if (pickUniqueResortPhotos(candidates, new Set(), 4, resortName).length >= 4) break;
	}

	const photos = pickUniqueResortPhotos(candidates, new Set(), 4, resortName);
	const payload: ResortMediaPayload = {
		slug,
		resort: resortName,
		country,
		photos,
		videoId: verifiedResortVideoId(catalog?.id || slug),
		webcamUrl: catalog?.webcamUrl || "",
		cached: false,
	};

	console.log(
		JSON.stringify({
			event: "resort_media_resolved",
			slug,
			candidates: candidates.length,
			photos: photos.length,
		}),
	);

	if (opts.kv && photos.length >= 3) {
		const write = opts.kv
			.put(cacheKey, JSON.stringify(payload), {
				expirationTtl: MEDIA_TTL_SECONDS,
			})
			.catch((err) => {
				console.log(
					JSON.stringify({
						event: "resort_media_kv_put_failed",
						slug,
						error: err instanceof Error ? err.message : String(err),
					}),
				);
			});
		if (opts.ctx) opts.ctx.waitUntil(write);
		else await write;
	}

	return payload;
}
