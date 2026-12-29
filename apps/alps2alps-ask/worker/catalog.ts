import {
	ARRIVAL_AIRPORTS,
	type ArrivalAirport,
	RESORTS_CATALOG,
	findCatalogResort,
	makeLiveResort,
	resolveArrivalAirport,
	slugifyResortId,
	type AlpineResort,
} from "./resorts.ts";

export interface LiveCatalogResort {
	id: number;
	name: string;
	country?: string;
	latitude?: number;
	longitude?: number;
}

const RENTAL_RESORTS_URL =
	"https://ski-rental.alps2alps.com/api/public/v1/resorts";
const CATALOG_KV_KEY = "catalog:v1:rental-resorts";
const CATALOG_TTL_SECONDS = 24 * 3600;

export const GATEWAY_COORDS: Record<string, { lat: number; lon: number }> = {
	GVA: { lat: 46.2381, lon: 6.109 },
	GNB: { lat: 45.3629, lon: 5.3294 },
	LYS: { lat: 45.7256, lon: 5.0811 },
	INN: { lat: 47.2602, lon: 11.3439 },
	SZG: { lat: 47.7933, lon: 13.0043 },
	BGY: { lat: 45.6739, lon: 9.7042 },
	MXP: { lat: 45.6306, lon: 8.7281 },
	ZRH: { lat: 47.4581, lon: 8.5555 },
	TRN: { lat: 45.2008, lon: 7.6496 },
	CMF: { lat: 45.6381, lon: 5.8802 },
	MUC: { lat: 48.3538, lon: 11.7861 },
	VCE: { lat: 45.5053, lon: 12.3519 },
};

export function normalizeResortText(input: string): string {
	return input
		.toLowerCase()
		.normalize("NFD")
		.replace(/[\u0300-\u036f]/g, "")
		.replace(/['’]/g, "")
		.replace(/[^a-z0-9]+/g, " ")
		.trim();
}

function haversineKm(
	aLat: number,
	aLon: number,
	bLat: number,
	bLon: number,
): number {
	const toRad = (n: number) => (n * Math.PI) / 180;
	const dLat = toRad(bLat - aLat);
	const dLon = toRad(bLon - aLon);
	const s =
		Math.sin(dLat / 2) ** 2 +
		Math.cos(toRad(aLat)) * Math.cos(toRad(bLat)) * Math.sin(dLon / 2) ** 2;
	return 6371 * 2 * Math.atan2(Math.sqrt(s), Math.sqrt(1 - s));
}

export function gatewayAirportCoords(
	iata?: string | null,
): { lat: number; lon: number } | null {
	if (!iata) return null;
	return GATEWAY_COORDS[iata.toUpperCase()] ?? null;
}

export function nearestGatewayAirport(
	lat?: number | null,
	lon?: number | null,
	country?: string,
): ArrivalAirport {
	if (
		typeof lat === "number" &&
		typeof lon === "number" &&
		Number.isFinite(lat) &&
		Number.isFinite(lon) &&
		!(lat === 0 && lon === 0)
	) {
		let best = ARRIVAL_AIRPORTS[0];
		let bestKm = Number.POSITIVE_INFINITY;
		for (const airport of ARRIVAL_AIRPORTS) {
			const coords = GATEWAY_COORDS[airport.iata];
			if (!coords) continue;
			const km = haversineKm(lat, lon, coords.lat, coords.lon);
			if (km < bestKm) {
				bestKm = km;
				best = airport;
			}
		}
		return best;
	}
	const c = normalizeResortText(country || "");
	if (c.includes("austria") || c.includes("osterreich")) {
		return resolveArrivalAirport("INN")!;
	}
	if (c.includes("switzerland") || c.includes("suiza") || c.includes("swiss")) {
		return resolveArrivalAirport("ZRH")!;
	}
	if (c.includes("italy") || c.includes("italia")) {
		return resolveArrivalAirport("MXP")!;
	}
	if (c.includes("germany") || c.includes("alemania")) {
		return resolveArrivalAirport("MUC")!;
	}
	return resolveArrivalAirport("GVA")!;
}

export function airportForResort(
	resort: Pick<AlpineResort, "airportCode" | "lat" | "lon" | "country">,
	override?: ArrivalAirport | null,
): ArrivalAirport {
	if (override?.iata) return override;
	const catalog = resolveArrivalAirport(resort.airportCode);
	if (catalog?.iata) return catalog;
	return nearestGatewayAirport(
		resort.lat,
		resort.lon,
		resort.country.en || resort.country.es,
	);
}

async function readKvJson<T>(
	kv: KVNamespace | undefined,
	key: string,
): Promise<T | null> {
	if (!kv) return null;
	try {
		const raw = await kv.get(key);
		if (!raw) return null;
		return JSON.parse(raw) as T;
	} catch {
		return null;
	}
}

async function writeKvJson(
	kv: KVNamespace | undefined,
	key: string,
	value: unknown,
	ctx?: ExecutionContext,
): Promise<void> {
	if (!kv) return;
	const write = kv.put(key, JSON.stringify(value), {
		expirationTtl: CATALOG_TTL_SECONDS,
	});
	if (ctx) ctx.waitUntil(write);
	else await write.catch(() => {});
}

async function fetchRentalResortPage(
	page: number,
): Promise<{ data: LiveCatalogResort[]; totalPages: number }> {
	const url = `${RENTAL_RESORTS_URL}?page=${page}&per_page=50`;
	const res = await fetch(url, {
		headers: { Accept: "application/json", "User-Agent": "alps2alps-ask/1.0" },
		signal: AbortSignal.timeout(8500),
	});
	if (!res.ok) return { data: [], totalPages: 1 };
	const json = (await res.json()) as {
		data?: LiveCatalogResort[];
		meta?: { total_pages?: number };
	};
	return {
		data: Array.isArray(json.data) ? json.data : [],
		totalPages: Math.max(1, json.meta?.total_pages ?? 1),
	};
}

export async function loadLiveResortCatalog(params: {
	kv?: KVNamespace;
	ctx?: ExecutionContext;
}): Promise<LiveCatalogResort[]> {
	const cached = await readKvJson<LiveCatalogResort[]>(
		params.kv,
		CATALOG_KV_KEY,
	);
	if (cached && cached.length > 0) return cached;

	const first = await fetchRentalResortPage(1);
	const pages = [first.data];
	for (let page = 2; page <= first.totalPages; page += 1) {
		const next = await fetchRentalResortPage(page);
		pages.push(next.data);
	}
	const resorts = pages.flat().filter((item) => item?.name);
	if (resorts.length > 0) {
		await writeKvJson(params.kv, CATALOG_KV_KEY, resorts, params.ctx);
	}
	return resorts;
}

export function matchLiveCatalogResort(
	query: string,
	catalog: LiveCatalogResort[],
): LiveCatalogResort | null {
	const norm = normalizeResortText(query);
	if (!norm) return null;
	const ranked = catalog
		.map((item) => ({ item, name: normalizeResortText(item.name) }))
		.filter((row) => row.name.length >= 4)
		.sort((a, b) => b.name.length - a.name.length);
	const exact = ranked.find((row) => row.name === norm);
	if (exact) return exact.item;
	const contains = ranked.find(
		(row) => norm.includes(row.name) || row.name.includes(norm),
	);
	return contains?.item ?? null;
}

export function extractNamedResortsFromCatalog(
	query: string,
	catalog: LiveCatalogResort[],
): string[] {
	const norm = ` ${normalizeResortText(query)} `;
	const found: string[] = [];
	const names = [
		...RESORTS_CATALOG.flatMap((resort) => [
			resort.name,
			resort.bookingQuery,
			resort.rentalQuery,
			resort.id.replace(/-/g, " "),
		]),
		...catalog.map((item) => item.name),
	]
		.map((name) => ({ raw: name, norm: normalizeResortText(name) }))
		.filter((row) => row.norm.length >= 4)
		.sort((a, b) => b.norm.length - a.norm.length);

	for (const row of names) {
		if (!norm.includes(` ${row.norm} `) && !norm.includes(row.norm)) continue;
		const already = found.some(
			(item) =>
				normalizeResortText(item) === row.norm ||
				normalizeResortText(item).includes(row.norm) ||
				row.norm.includes(normalizeResortText(item)),
		);
		if (!already) found.push(row.raw);
	}
	return found;
}

export function extractCountryPreferences(query: string): string[] {
	const norm = normalizeResortText(query);
	const found: string[] = [];
	if (/\b(austria|austriaco|tirol|tyrol)\b/.test(norm)) found.push("Austria");
	if (/\b(switzerland|suiza|swiss|suizo|suiza)\b/.test(norm)) {
		found.push("Switzerland");
	}
	if (/\b(france|francia|french|frances)\b/.test(norm)) found.push("France");
	if (/\b(italy|italia|italian|italiano)\b/.test(norm)) found.push("Italy");
	return found;
}

export function liveResortFromCatalogHit(params: {
	hit: LiveCatalogResort;
	airport?: ArrivalAirport | null;
}): AlpineResort {
	const curated = findCatalogResort(params.hit.name);
	const airport =
		params.airport ??
		(curated
			? airportForResort(curated)
			: nearestGatewayAirport(
					params.hit.latitude,
					params.hit.longitude,
					params.hit.country,
				));
	if (curated) {
		return makeLiveResort({
			name: curated.name,
			country: curated.country.en,
			lat: params.hit.latitude ?? curated.lat,
			lon: params.hit.longitude ?? curated.lon,
			airport,
		});
	}
	return makeLiveResort({
		name: params.hit.name,
		country: params.hit.country,
		lat: params.hit.latitude,
		lon: params.hit.longitude,
		airport,
	});
}

export function bookingLocationKvKey(query: string, type: string): string {
	return `loc:v1:${type}:${normalizeResortText(query).slice(0, 80)}`;
}

export { slugifyResortId };
