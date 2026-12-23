interface Env {
	ASSETS: Fetcher;
	PREVIEWS_BUCKET?: R2Bucket;
}

type DeviceMode = "desktop" | "mobile";

const CORS_HEADERS: Record<string, string> = {
	"Access-Control-Allow-Origin": "*",
	"Access-Control-Allow-Methods": "GET, OPTIONS",
	"Access-Control-Allow-Headers": "Content-Type",
	"X-Content-Type-Options": "nosniff",
};

const TTL_MS = 24 * 60 * 60 * 1000; // 24h daily cache in R2

const SITE_ALIASES: Record<string, string> = {
	recetaspati: "https://recetaspati.com",
	"porfolio-recetaspati": "https://porfolio.recetaspati.com",
	perretex: "https://perretex.com",
	playground: "https://docs.clever.gy/playground",
	shrek: "https://shrek-atn.pages.dev",
	blurgy: "https://blurgy.pages.dev",
	mimo: "https://regalos.pages.dev",
	bombardino: "https://bombardino1.pages.dev",
	universitaurio: "https://universitaurio.pages.dev",
	alerami: "https://alerami.com/es/",
};

const CRON_SITES = [
	"https://recetaspati.com",
	"https://perretex.com",
	"https://docs.clever.gy/playground",
	"https://shrek-atn.pages.dev",
	"https://blurgy.pages.dev",
	"https://regalos.pages.dev",
	"https://bombardino1.pages.dev",
];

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

function normalizeTargetUrl(raw: string | null): string | null {
	if (!raw) return null;
	const trimmed = raw.trim();
	if (!trimmed) return null;
	const aliasHit = SITE_ALIASES[trimmed.toLowerCase()];
	const candidate = aliasHit ?? (/^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`);
	try {
		const u = new URL(candidate);
		if (u.protocol !== "https:" && u.protocol !== "http:") return null;
		const host = u.hostname.toLowerCase();
		if (
			host === "localhost" ||
			host === "127.0.0.1" ||
			host === "0.0.0.0" ||
			host.endsWith(".local") ||
			host.startsWith("10.") ||
			host.startsWith("192.168.") ||
			/^172\.(1[6-9]|2\d|3[01])\./.test(host) ||
			host.includes(":")
		) {
			return null;
		}
		return u.toString();
	} catch {
		return null;
	}
}

async function hashKey(url: string, device: DeviceMode): Promise<string> {
	const data = new TextEncoder().encode(`${url}|${device}`);
	const digest = await crypto.subtle.digest("SHA-256", data);
	const hex = Array.from(new Uint8Array(digest))
		.slice(0, 10)
		.map((b) => b.toString(16).padStart(2, "0"))
		.join("");
	return `site-preview/v1/${hex}-${device}.png`;
}

async function captureFreshScreenshot(
	targetUrl: string,
	device: DeviceMode,
): Promise<{ body: ArrayBuffer; contentType: string } | null> {
	// 1. Microlink Screenshot API (clean real Chromium viewport capture)
	try {
		const ml = new URL("https://api.microlink.io/");
		ml.searchParams.set("url", targetUrl);
		ml.searchParams.set("screenshot", "true");
		ml.searchParams.set("meta", "false");
		ml.searchParams.set("embed", "screenshot.url");
		if (device === "mobile") {
			ml.searchParams.set("viewport.width", "390");
			ml.searchParams.set("viewport.height", "844");
			ml.searchParams.set("viewport.isMobile", "true");
			ml.searchParams.set("viewport.deviceScaleFactor", "2");
		} else {
			ml.searchParams.set("viewport.width", "1280");
			ml.searchParams.set("viewport.height", "800");
			ml.searchParams.set("viewport.deviceScaleFactor", "1.5");
		}

		const res = await fetch(ml.toString(), {
			headers: { "User-Agent": "alerami-site-preview/1.0" },
			redirect: "follow",
		});
		const ct = res.headers.get("content-type") || "";
		if (res.ok && ct.startsWith("image/")) {
			const buf = await res.arrayBuffer();
			if (buf.byteLength > 2_000) {
				return { body: buf, contentType: ct };
			}
		}
	} catch {
		// fallback below
	}

	// 2. Fallback: thum.io screenshot
	try {
		const width = device === "mobile" ? 420 : 1280;
		const crop = device === "mobile" ? 844 : 800;
		const thumUrl = `https://image.thum.io/get/width/${width}/crop/${crop}/noanimate/${targetUrl}`;
		const res = await fetch(thumUrl, {
			headers: { "User-Agent": "alerami-site-preview/1.0" },
			redirect: "follow",
		});
		const ct = res.headers.get("content-type") || "";
		if (res.ok && ct.startsWith("image/")) {
			const buf = await res.arrayBuffer();
			if (buf.byteLength > 2_000) {
				return { body: buf, contentType: ct };
			}
		}
	} catch {
		// ignore
	}

	return null;
}

async function getOrCaptureScreenshot(
	env: Env,
	targetUrl: string,
	device: DeviceMode,
	forceRefresh = false,
): Promise<{
	body: ArrayBuffer | ReadableStream;
	contentType: string;
	capturedAt: string;
	cacheStatus: "HIT-R2" | "MISS-CAPTURED";
} | null> {
	const key = await hashKey(targetUrl, device);

	if (env.PREVIEWS_BUCKET && !forceRefresh) {
		try {
			const obj = await env.PREVIEWS_BUCKET.get(key);
			if (obj) {
				const capturedAt = obj.customMetadata?.capturedAt || obj.uploaded.toISOString();
				const age = Date.now() - Date.parse(capturedAt);
				if (!Number.isNaN(age) && age < TTL_MS) {
					return {
						body: obj.body,
						contentType: obj.httpMetadata?.contentType || "image/png",
						capturedAt,
						cacheStatus: "HIT-R2",
					};
				}
			}
		} catch {
			// continue to capture
		}
	}

	const fresh = await captureFreshScreenshot(targetUrl, device);
	if (!fresh) return null;

	const capturedAt = new Date().toISOString();
	if (env.PREVIEWS_BUCKET) {
		try {
			await env.PREVIEWS_BUCKET.put(key, fresh.body, {
				httpMetadata: {
					contentType: fresh.contentType,
					cacheControl: "public, max-age=86400",
				},
				customMetadata: {
					url: targetUrl,
					device,
					capturedAt,
				},
			});
		} catch {
			// non-fatal
		}
	}

	return {
		body: fresh.body,
		contentType: fresh.contentType,
		capturedAt,
		cacheStatus: "MISS-CAPTURED",
	};
}

export default {
	async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
		if (request.method === "OPTIONS") {
			return new Response(null, { status: 204, headers: CORS_HEADERS });
		}

		const url = new URL(request.url);
		let pathname = url.pathname;
		if (pathname === "/site-preview") pathname = "/";
		else if (pathname.startsWith("/site-preview/")) {
			pathname = pathname.slice("/site-preview".length);
		}

		if (pathname === "/health") {
			return Response.json(
				{ ok: true, service: "mfe-site-preview" },
				{ headers: CORS_HEADERS },
			);
		}

		if (pathname === "/api/screenshot" && request.method === "GET") {
			const targetUrl = normalizeTargetUrl(url.searchParams.get("url"));
			if (!targetUrl) {
				return Response.json(
					{ error: "URL inválida o no permitida" },
					{ status: 400, headers: CORS_HEADERS },
				);
			}
			const device: DeviceMode =
				url.searchParams.get("device") === "mobile" ? "mobile" : "desktop";
			const forceRefresh = url.searchParams.get("refresh") === "1";

			const cache = caches.default;
			const cacheKey = new Request(url.toString(), { method: "GET" });
			if (!forceRefresh) {
				const edgeCached = await cache.match(cacheKey);
				if (edgeCached) return withCors(edgeCached);
			}

			const result = await getOrCaptureScreenshot(env, targetUrl, device, forceRefresh);
			if (!result) {
				return Response.json(
					{ error: "No se pudo capturar la web" },
					{ status: 502, headers: CORS_HEADERS },
				);
			}

			const response = new Response(result.body, {
				status: 200,
				headers: {
					...CORS_HEADERS,
					"Content-Type": result.contentType,
					"Cache-Control": "public, max-age=3600, s-maxage=86400",
					"X-Preview-Cache": result.cacheStatus,
					"X-Captured-At": result.capturedAt,
				},
			});

			if (!forceRefresh) {
				ctx.waitUntil(cache.put(cacheKey, response.clone()));
			}
			return response;
		}

		const assetUrl = new URL(request.url);
		assetUrl.pathname = pathname;
		const assetRes = await env.ASSETS.fetch(new Request(assetUrl, request));
		return withCors(assetRes);
	},

	async scheduled(_controller: ScheduledController, env: Env, ctx: ExecutionContext) {
		ctx.waitUntil(
			(async () => {
				for (const site of CRON_SITES) {
					await getOrCaptureScreenshot(env, site, "desktop", true);
					await getOrCaptureScreenshot(env, site, "mobile", true);
				}
			})(),
		);
	},
};
