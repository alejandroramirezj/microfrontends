interface Env {
	ASSETS: Fetcher;
	STRAVA_CLIENT_ID?: string;
	STRAVA_CLIENT_SECRET?: string;
	STRAVA_REFRESH_TOKEN?: string;
}

interface StravaActivity {
	id: number;
	name: string;
	distance: number; // meters
	moving_time: number; // seconds
	total_elevation_gain: number; // meters
	type: string;
	sport_type?: string;
	start_date_local: string;
	map?: {
		summary_polyline?: string;
	};
}

interface BucketPoint {
	label: string;
	km: number;
	count: number;
}

const CORS_HEADERS: Record<string, string> = {
	"Access-Control-Allow-Origin": "*",
	"Access-Control-Allow-Methods": "GET, OPTIONS",
	"Access-Control-Allow-Headers": "Content-Type",
};

function withCors(res: Response): Response {
	const headers = new Headers(res.headers);
	for (const [k, v] of Object.entries(CORS_HEADERS)) {
		headers.set(k, v);
	}
	return new Response(res.body, {
		status: res.status,
		statusText: res.statusText,
		headers,
	});
}

/** Decode Google/Strava encoded polyline into normalized [x, y] pairs inside 0..100 */
function decodePolylineToNormalized(encoded?: string): Array<[number, number]> {
	if (!encoded) return [];
	const raw: Array<[number, number]> = [];
	let index = 0;
	let lat = 0;
	let lng = 0;

	while (index < encoded.length) {
		let b = 0;
		let shift = 0;
		let result = 0;
		do {
			b = encoded.charCodeAt(index++) - 63;
			result |= (b & 0x1f) << shift;
			shift += 5;
		} while (b >= 0x20 && index < encoded.length);
		lat += result & 1 ? ~(result >> 1) : result >> 1;

		shift = 0;
		result = 0;
		do {
			b = encoded.charCodeAt(index++) - 63;
			result |= (b & 0x1f) << shift;
			shift += 5;
		} while (b >= 0x20 && index < encoded.length);
		lng += result & 1 ? ~(result >> 1) : result >> 1;

		raw.push([lat / 1e5, lng / 1e5]);
	}

	if (raw.length < 2) return [];

	// Downsample to max ~90 points so JSON & SVG stay super light
	const step = Math.max(1, Math.floor(raw.length / 90));
	const sampled = raw.filter((_, i) => i % step === 0 || i === raw.length - 1);

	let minLat = Number.POSITIVE_INFINITY;
	let maxLat = Number.NEGATIVE_INFINITY;
	let minLng = Number.POSITIVE_INFINITY;
	let maxLng = Number.NEGATIVE_INFINITY;
	for (const [la, ln] of sampled) {
		if (la < minLat) minLat = la;
		if (la > maxLat) maxLat = la;
		if (ln < minLng) minLng = ln;
		if (ln > maxLng) maxLng = ln;
	}

	const spanLat = Math.max(1e-5, maxLat - minLat);
	const spanLng = Math.max(1e-5, maxLng - minLng);
	const scale = Math.max(spanLat, spanLng);
	const padX = ((scale - spanLng) / 2 / scale) * 84 + 8;
	const padY = ((scale - spanLat) / 2 / scale) * 84 + 8;

	return sampled.map(([la, ln]) => {
		const x = padX + ((ln - minLng) / scale) * 84;
		const y = 100 - (padY + ((la - minLat) / scale) * 84);
		return [Number(x.toFixed(1)), Number(y.toFixed(1))];
	});
}

function matchesSport(activity: StravaActivity, sport: string): boolean {
	if (!sport || sport === "all") return true;
	const t = (activity.sport_type || activity.type || "").toLowerCase();
	if (sport === "run") return t.includes("run");
	if (sport === "ride") return t.includes("ride") || t.includes("bike");
	if (sport === "walk") return t.includes("walk") || t.includes("hike");
	if (sport === "swim") return t.includes("swim");
	return t.includes(sport);
}

function normalizePeriod(raw: string | null): "week" | "month" | "year" {
	const clean = (raw || "year").trim().toLowerCase();
	if (clean === "week" || clean === "7d") return "week";
	if (clean === "month" || clean === "30d") return "month";
	return "year";
}

function formatPace(distanceMeters: number, movingTimeSec: number, type: string): string {
	const km = distanceMeters / 1000;
	if (km <= 0 || movingTimeSec <= 0) return "";
	if (type.toLowerCase().includes("ride")) {
		const kmh = km / (movingTimeSec / 3600);
		return `${kmh.toFixed(1).replace(".", ",")} km/h`;
	}
	const secPerKm = movingTimeSec / km;
	const mins = Math.floor(secPerKm / 60);
	const secs = Math.round(secPerKm % 60);
	return `${mins}:${String(secs).padStart(2, "0")} /km`;
}

function buildBuckets(
	activities: StravaActivity[],
	period: "week" | "month" | "year",
): BucketPoint[] {
	const now = new Date();

	if (period === "week") {
		const days = ["D", "L", "M", "X", "J", "V", "S"];
		const buckets: Array<BucketPoint & { key: string }> = [];
		for (let i = 6; i >= 0; i--) {
			const d = new Date(now.getTime() - i * 86400 * 1000);
			const key = d.toISOString().slice(0, 10);
			buckets.push({ key, label: days[d.getUTCDay()], km: 0, count: 0 });
		}
		const map = new Map(buckets.map((b) => [b.key, b]));
		for (const a of activities) {
			const key = a.start_date_local.slice(0, 10);
			const b = map.get(key);
			if (b) {
				b.km += a.distance / 1000;
				b.count += 1;
			}
		}
		return buckets.map(({ label, km, count }) => ({
			label,
			km: Number(km.toFixed(1)),
			count,
		}));
	}

	if (period === "month") {
		// 6 buckets of 5 days over the last 30 days
		const buckets: BucketPoint[] = [];
		for (let i = 5; i >= 0; i--) {
			const start = new Date(now.getTime() - (i + 1) * 5 * 86400 * 1000);
			const end = new Date(now.getTime() - i * 5 * 86400 * 1000);
			let km = 0;
			let count = 0;
			for (const a of activities) {
				const t = new Date(a.start_date_local).getTime();
				if (t > start.getTime() && t <= end.getTime()) {
					km += a.distance / 1000;
					count += 1;
				}
			}
			buckets.push({
				label: `${end.getUTCDate()}/${end.getUTCMonth() + 1}`,
				km: Number(km.toFixed(1)),
				count,
			});
		}
		return buckets;
	}

	// Year: 12 months (rolling last 12 months or Jan..Dec current year)
	const monthNames = ["E", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"];
	const year = now.getUTCFullYear();
	const buckets: BucketPoint[] = monthNames.map((label) => ({
		label,
		km: 0,
		count: 0,
	}));
	for (const a of activities) {
		const d = new Date(a.start_date_local);
		if (d.getUTCFullYear() === year) {
			const m = d.getUTCMonth();
			buckets[m].km += a.distance / 1000;
			buckets[m].count += 1;
		}
	}
	return buckets.map((b) => ({ ...b, km: Number(b.km.toFixed(1)) }));
}

function buildDemoPayload(period: "week" | "month" | "year", sport: string) {
	const demoPolyline: Array<[number, number]> = [
		[14, 72], [19, 64], [25, 56], [30, 44], [38, 36], [49, 28],
		[60, 24], [72, 29], [80, 40], [84, 52], [79, 65], [68, 72],
		[56, 70], [45, 76], [32, 78], [22, 74], [16, 71],
	];

	const bucketsByPeriod: Record<"week" | "month" | "year", BucketPoint[]> = {
		week: [
			{ label: "L", km: 6.2, count: 1 },
			{ label: "M", km: 0, count: 0 },
			{ label: "X", km: 8.5, count: 1 },
			{ label: "J", km: 0, count: 0 },
			{ label: "V", km: 5.4, count: 1 },
			{ label: "S", km: 12.1, count: 1 },
			{ label: "D", km: 7.3, count: 1 },
		],
		month: [
			{ label: "21/11", km: 18.4, count: 3 },
			{ label: "26/11", km: 24.1, count: 3 },
			{ label: "1/12", km: 15.8, count: 2 },
			{ label: "6/12", km: 29.6, count: 4 },
			{ label: "11/12", km: 21.0, count: 3 },
			{ label: "16/12", km: 32.5, count: 4 },
		],
		year: [
			{ label: "E", km: 42, count: 6 },
			{ label: "F", km: 54, count: 7 },
			{ label: "M", km: 68, count: 9 },
			{ label: "A", km: 49, count: 6 },
			{ label: "M", km: 76, count: 10 },
			{ label: "J", km: 61, count: 8 },
			{ label: "J", km: 52, count: 7 },
			{ label: "A", km: 38, count: 5 },
			{ label: "S", km: 72, count: 9 },
			{ label: "O", km: 84, count: 11 },
			{ label: "N", km: 65, count: 8 },
			{ label: "D", km: 48, count: 6 },
		],
	};

	const buckets = bucketsByPeriod[period];
	const totalKm = Number(buckets.reduce((s, b) => s + b.km, 0).toFixed(1));
	const totalActivities = buckets.reduce((s, b) => s + b.count, 0);

	return {
		source: "demo" as const,
		period,
		sport,
		totalKm,
		totalActivities,
		totalElevationM: Math.round(totalKm * 9.5),
		buckets,
		latest: {
			name: "Carrera por el Retiro",
			km: 8.5,
			pace: "4:58 /km",
			date: "2026-12-15",
			sport: "Run",
			polyline: demoPolyline,
		},
	};
}

async function fetchLiveStrava(
	env: Env,
	period: "week" | "month" | "year",
	sport: string,
) {
	if (
		!env.STRAVA_CLIENT_ID ||
		!env.STRAVA_CLIENT_SECRET ||
		!env.STRAVA_REFRESH_TOKEN
	) {
		return null;
	}

	const tokenRes = await fetch("https://www.strava.com/oauth/token", {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify({
			client_id: env.STRAVA_CLIENT_ID,
			client_secret: env.STRAVA_CLIENT_SECRET,
			grant_type: "refresh_token",
			refresh_token: env.STRAVA_REFRESH_TOKEN,
		}),
	});
	if (!tokenRes.ok) return null;

	const tokenJson = (await tokenRes.json()) as { access_token?: string };
	if (!tokenJson.access_token) return null;

	const now = new Date();
	let afterSec: number;
	if (period === "week") {
		afterSec = Math.floor((now.getTime() - 7 * 86400 * 1000) / 1000);
	} else if (period === "month") {
		afterSec = Math.floor((now.getTime() - 30 * 86400 * 1000) / 1000);
	} else {
		afterSec = Math.floor(
			Date.UTC(now.getUTCFullYear(), 0, 1, 0, 0, 0) / 1000,
		);
	}

	const rawActivities: StravaActivity[] = [];
	for (let page = 1; page <= 5; page++) {
		const actRes = await fetch(
			`https://www.strava.com/api/v3/athlete/activities?after=${afterSec}&per_page=200&page=${page}`,
			{
				headers: { Authorization: `Bearer ${tokenJson.access_token}` },
			},
		);
		if (!actRes.ok) {
			if (page === 1) return null;
			break;
		}
		const batch = (await actRes.json()) as StravaActivity[];
		rawActivities.push(...batch);
		if (batch.length < 200) break;
	}
	const filtered = rawActivities
		.filter((a) => matchesSport(a, sport))
		.sort((a, b) =>
			a.start_date_local < b.start_date_local
				? 1
				: a.start_date_local > b.start_date_local
					? -1
					: 0,
		);

	const totalKm = Number(
		filtered.reduce((sum, a) => sum + (a.distance || 0) / 1000, 0).toFixed(1),
	);
	const totalElevationM = Math.round(
		filtered.reduce((sum, a) => sum + (a.total_elevation_gain || 0), 0),
	);
	const buckets = buildBuckets(filtered, period);

	const latestRaw =
		filtered.find((a) => a.map?.summary_polyline) || filtered[0] || null;
	const latest = latestRaw
		? {
				name: latestRaw.name,
				km: Number((latestRaw.distance / 1000).toFixed(1)),
				pace: formatPace(
					latestRaw.distance,
					latestRaw.moving_time,
					latestRaw.sport_type || latestRaw.type,
				),
				date: latestRaw.start_date_local.slice(0, 10),
				sport: latestRaw.sport_type || latestRaw.type,
				polyline: decodePolylineToNormalized(latestRaw.map?.summary_polyline),
			}
		: null;

	return {
		source: "strava-live" as const,
		period,
		sport,
		totalKm,
		totalActivities: filtered.length,
		totalElevationM,
		buckets,
		latest,
	};
}

export default {
	async fetch(
		request: Request,
		env: Env,
		ctx: ExecutionContext,
	): Promise<Response> {
		if (request.method === "OPTIONS") {
			return new Response(null, { status: 204, headers: CORS_HEADERS });
		}

		const url = new URL(request.url);
		let pathname = url.pathname;
		if (pathname === "/strava") pathname = "/";
		else if (pathname.startsWith("/strava/")) {
			pathname = pathname.slice("/strava".length);
		}

		if (pathname === "/health") {
			return Response.json(
				{
					ok: true,
					service: "mfe-strava",
					connected: Boolean(
						env.STRAVA_CLIENT_ID &&
							env.STRAVA_CLIENT_SECRET &&
							env.STRAVA_REFRESH_TOKEN,
					),
				},
				{ headers: CORS_HEADERS },
			);
		}

		if (pathname === "/api/stats" && request.method === "GET") {
			const cacheKey = new Request(url.toString(), { method: "GET" });
			const cache = caches.default;
			const cached = await cache.match(cacheKey);
			if (cached) return withCors(cached);

			const period = normalizePeriod(url.searchParams.get("period"));
			const sport = (url.searchParams.get("sport") || "all")
				.trim()
				.toLowerCase();

			const live = await fetchLiveStrava(env, period, sport);
			const payload = live ?? buildDemoPayload(period, sport);

			const res = Response.json(payload, {
				headers: {
					...CORS_HEADERS,
					"Cache-Control": "public, max-age=600, s-maxage=900",
				},
			});
			ctx.waitUntil(cache.put(cacheKey, res.clone()));
			return res;
		}

		const assetUrl = new URL(request.url);
		assetUrl.pathname = pathname;
		const assetRes = await env.ASSETS.fetch(new Request(assetUrl, request));
		return withCors(assetRes);
	},
};
