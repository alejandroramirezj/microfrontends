import {
	gatewayAirportCoords,
	loadLiveResortCatalog,
	matchLiveCatalogResort,
	normalizeResortText,
} from "./catalog.ts";
import {
	findCatalogResort,
	resolveArrivalAirport,
	slugifyResortId,
} from "./resorts.ts";

export interface RoutePoint {
	lat: number;
	lon: number;
}

export interface TransferRouteResult {
	airport: {
		code: string;
		name: string;
		lat: number;
		lon: number;
	};
	resort: {
		id: string;
		name: string;
		lat: number;
		lon: number;
	};
	geometry: {
		type: "LineString";
		coordinates: [number, number][];
	};
	distanceKm: number;
	durationMinutes: number;
	source: "osrm" | "fallback";
	cached: boolean;
}

const ROUTE_TTL_SECONDS = 30 * 24 * 3600;
const GEOCODE_TTL_SECONDS = 30 * 24 * 3600;
const OSRM_TIMEOUT_MS = 6500;
const GEOCODE_TIMEOUT_MS = 4500;
const USER_AGENT = "alps2alps-ask/1.0 (transfer-map)";

export function sanitizeRouteToken(value: string): string | null {
	const raw = value.trim();
	if (!raw || raw.includes("..") || raw.includes("/") || raw.includes("\\")) {
		return null;
	}
	const token = raw
		.toLowerCase()
		.normalize("NFD")
		.replace(/[\u0300-\u036f]/g, "")
		.replace(/['’]/g, "")
		.replace(/[^a-z0-9:_-]+/g, "-")
		.replace(/-+/g, "-")
		.replace(/^-|-$/g, "")
		.slice(0, 80);
	if (!token) return null;
	return token;
}

export function routeCacheKey(airport: string, resort: string): string {
	const from = sanitizeRouteToken(airport) || "airport";
	const to = sanitizeRouteToken(resort) || "resort";
	return `route:v1:${from}:${to}`;
}

export function isFiniteCoord(lat: unknown, lon: unknown): boolean {
	return (
		typeof lat === "number" &&
		typeof lon === "number" &&
		Number.isFinite(lat) &&
		Number.isFinite(lon) &&
		Math.abs(lat) <= 85 &&
		Math.abs(lon) <= 180 &&
		!(lat === 0 && lon === 0)
	);
}

export function haversineKm(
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

export function curvedArcCoordinates(
	from: RoutePoint,
	to: RoutePoint,
	steps = 24,
): [number, number][] {
	const coords: [number, number][] = [];
	const dx = to.lon - from.lon;
	const dy = to.lat - from.lat;
	const dist = Math.hypot(dx, dy) || 0.01;
	const nx = -dy / dist;
	const ny = dx / dist;
	const bulge = Math.min(0.55, Math.max(0.12, dist * 0.28));
	const cx = (from.lon + to.lon) / 2 + nx * bulge;
	const cy = (from.lat + to.lat) / 2 + ny * bulge;
	for (let i = 0; i <= steps; i += 1) {
		const t = i / steps;
		const u = 1 - t;
		const lon = u * u * from.lon + 2 * u * t * cx + t * t * to.lon;
		const lat = u * u * from.lat + 2 * u * t * cy + t * t * to.lat;
		coords.push([lon, lat]);
	}
	return coords;
}

function estimateDriveMinutes(distanceKm: number): number {
	return Math.max(18, Math.round((distanceKm / 68) * 60));
}

export function buildFallbackRoute(params: {
	airport: TransferRouteResult["airport"];
	resort: TransferRouteResult["resort"];
	durationMinutes?: number | null;
	distanceKm?: number | null;
}): TransferRouteResult {
	const straight = haversineKm(
		params.airport.lat,
		params.airport.lon,
		params.resort.lat,
		params.resort.lon,
	);
	const distanceKm =
		typeof params.distanceKm === "number" && params.distanceKm > 0
			? Math.round(params.distanceKm)
			: Math.max(1, Math.round(straight * 1.35));
	const durationMinutes =
		typeof params.durationMinutes === "number" && params.durationMinutes > 0
			? Math.round(params.durationMinutes)
			: estimateDriveMinutes(distanceKm);
	return {
		airport: params.airport,
		resort: params.resort,
		geometry: {
			type: "LineString",
			coordinates: curvedArcCoordinates(params.airport, params.resort),
		},
		distanceKm,
		durationMinutes,
		source: "fallback",
		cached: false,
	};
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
	ttl: number,
	ctx?: ExecutionContext,
): Promise<void> {
	if (!kv) return;
	const write = kv.put(key, JSON.stringify(value), { expirationTtl: ttl });
	if (ctx) ctx.waitUntil(write);
	else await write.catch(() => undefined);
}

async function geocodePlace(
	query: string,
	kv: KVNamespace | undefined,
	ctx?: ExecutionContext,
): Promise<RoutePoint | null> {
	const key = `geo:v1:${normalizeResortText(query).slice(0, 80)}`;
	const cached = await readKvJson<RoutePoint>(kv, key);
	if (cached && isFiniteCoord(cached.lat, cached.lon)) return cached;
	try {
		const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}&count=1&language=en&format=json`;
		const res = await fetch(url, {
			headers: { Accept: "application/json", "User-Agent": USER_AGENT },
			signal: AbortSignal.timeout(GEOCODE_TIMEOUT_MS),
		});
		if (!res.ok) return null;
		const json = (await res.json()) as {
			results?: Array<{ latitude?: number; longitude?: number }>;
		};
		const hit = json.results?.[0];
		if (!hit || !isFiniteCoord(hit.latitude, hit.longitude)) return null;
		const point = { lat: hit.latitude as number, lon: hit.longitude as number };
		await writeKvJson(kv, key, point, GEOCODE_TTL_SECONDS, ctx);
		return point;
	} catch {
		return null;
	}
}

async function resolveResortPoint(params: {
	resort: string;
	lat?: number | null;
	lon?: number | null;
	kv?: KVNamespace;
	ctx?: ExecutionContext;
}): Promise<TransferRouteResult["resort"] | null> {
	if (isFiniteCoord(params.lat, params.lon)) {
		const catalog = findCatalogResort(params.resort);
		return {
			id: catalog?.id || slugifyResortId(params.resort) || "resort",
			name: catalog?.name || params.resort,
			lat: params.lat as number,
			lon: params.lon as number,
		};
	}

	const curated = findCatalogResort(params.resort);
	if (curated && isFiniteCoord(curated.lat, curated.lon)) {
		return {
			id: curated.id,
			name: curated.name,
			lat: curated.lat,
			lon: curated.lon,
		};
	}

	const liveCatalog = await loadLiveResortCatalog({
		kv: params.kv,
		ctx: params.ctx,
	});
	const liveHit = matchLiveCatalogResort(params.resort, liveCatalog);
	if (liveHit && isFiniteCoord(liveHit.latitude, liveHit.longitude)) {
		return {
			id: slugifyResortId(liveHit.name) || "resort",
			name: liveHit.name,
			lat: liveHit.latitude as number,
			lon: liveHit.longitude as number,
		};
	}

	const geocoded = await geocodePlace(
		`${params.resort} ski resort Alps`,
		params.kv,
		params.ctx,
	);
	if (!geocoded) return null;
	return {
		id: slugifyResortId(params.resort) || "resort",
		name: liveHit?.name || params.resort,
		lat: geocoded.lat,
		lon: geocoded.lon,
	};
}

async function resolveAirportPoint(params: {
	airport: string;
	lat?: number | null;
	lon?: number | null;
	kv?: KVNamespace;
	ctx?: ExecutionContext;
}): Promise<TransferRouteResult["airport"] | null> {
	const resolved = resolveArrivalAirport(params.airport);
	const code = (resolved?.iata || params.airport).toUpperCase().slice(0, 3);
	const name = resolved?.name || `${code} Airport`;
	if (isFiniteCoord(params.lat, params.lon)) {
		return {
			code: code || "APT",
			name,
			lat: params.lat as number,
			lon: params.lon as number,
		};
	}
	const known = gatewayAirportCoords(code);
	if (known) {
		return { code, name, lat: known.lat, lon: known.lon };
	}
	const geocoded = await geocodePlace(`${name} airport`, params.kv, params.ctx);
	if (!geocoded) return null;
	return { code: code || "APT", name, lat: geocoded.lat, lon: geocoded.lon };
}

async function fetchOsrmRoute(
	from: RoutePoint,
	to: RoutePoint,
): Promise<{
	coordinates: [number, number][];
	distanceKm: number;
	durationMinutes: number;
} | null> {
	const url = `https://router.project-osrm.org/route/v1/driving/${from.lon},${from.lat};${to.lon},${to.lat}?overview=simplified&geometries=geojson`;
	try {
		const res = await fetch(url, {
			headers: { Accept: "application/json", "User-Agent": USER_AGENT },
			signal: AbortSignal.timeout(OSRM_TIMEOUT_MS),
		});
		if (!res.ok) return null;
		const json = (await res.json()) as {
			code?: string;
			routes?: Array<{
				distance?: number;
				duration?: number;
				geometry?: { type?: string; coordinates?: [number, number][] };
			}>;
		};
		const route = json.routes?.[0];
		const coordinates = route?.geometry?.coordinates;
		if (
			json.code !== "Ok" ||
			!route ||
			!Array.isArray(coordinates) ||
			coordinates.length < 2
		) {
			return null;
		}
		return {
			coordinates,
			distanceKm: Math.max(1, Math.round((route.distance || 0) / 1000)),
			durationMinutes: Math.max(1, Math.round((route.duration || 0) / 60)),
		};
	} catch {
		return null;
	}
}

export async function resolveTransferRoute(params: {
	airport: string;
	resort: string;
	airportLat?: number | null;
	airportLon?: number | null;
	resortLat?: number | null;
	resortLon?: number | null;
	durationMinutes?: number | null;
	distanceKm?: number | null;
	kv?: KVNamespace;
	ctx?: ExecutionContext;
}): Promise<TransferRouteResult | null> {
	const airport = await resolveAirportPoint({
		airport: params.airport,
		lat: params.airportLat,
		lon: params.airportLon,
		kv: params.kv,
		ctx: params.ctx,
	});
	const resort = await resolveResortPoint({
		resort: params.resort,
		lat: params.resortLat,
		lon: params.resortLon,
		kv: params.kv,
		ctx: params.ctx,
	});
	if (!airport || !resort) return null;

	const cacheKey = routeCacheKey(airport.code, resort.id);
	const cached = await readKvJson<TransferRouteResult>(params.kv, cacheKey);
	if (
		cached?.geometry?.coordinates?.length &&
		cached.source === "osrm" &&
		isFiniteCoord(cached.airport?.lat, cached.airport?.lon) &&
		isFiniteCoord(cached.resort?.lat, cached.resort?.lon)
	) {
		return { ...cached, cached: true };
	}

	const osrm = await fetchOsrmRoute(airport, resort);
	if (osrm) {
		const result: TransferRouteResult = {
			airport,
			resort,
			geometry: { type: "LineString", coordinates: osrm.coordinates },
			distanceKm: osrm.distanceKm,
			durationMinutes: osrm.durationMinutes,
			source: "osrm",
			cached: false,
		};
		await writeKvJson(params.kv, cacheKey, result, ROUTE_TTL_SECONDS, params.ctx);
		return result;
	}

	return buildFallbackRoute({
		airport,
		resort,
		durationMinutes: params.durationMinutes,
		distanceKm: params.distanceKm,
	});
}

export function parseOptionalNumber(value: string | null): number | null {
	if (!value) return null;
	const n = Number.parseFloat(value);
	return Number.isFinite(n) ? n : null;
}
