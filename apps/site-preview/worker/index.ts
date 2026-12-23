import puppeteer from "@cloudflare/puppeteer";

interface Env {
	ASSETS: Fetcher;
	PREVIEWS_BUCKET?: R2Bucket;
	BROWSER?: Fetcher;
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
	"https://porfolio.recetaspati.com",
	"https://alerami.com/es/",
	"https://perretex.com",
	"https://regalos.pages.dev",
	"https://shrek-atn.pages.dev",
	"https://bombardino1.pages.dev",
	"https://blurgy.pages.dev",
	"https://docs.clever.gy/playground",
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
	return `site-preview/v2/${hex}-${device}.webp`;
}

async function captureFreshScreenshot(
	env: Env,
	targetUrl: string,
	device: DeviceMode,
): Promise<{ body: ArrayBuffer | Uint8Array; contentType: string } | { error: string }> {
	if (!env.BROWSER) {
		return { error: "BROWSER binding not configured" };
	}

	let browser: Awaited<ReturnType<typeof puppeteer.launch>> | null = null;
	try {
		browser = await puppeteer.launch(env.BROWSER);
		const page = await browser.newPage();

		if (device === "mobile") {
			await page.setViewport({
				width: 390,
				height: 844,
				deviceScaleFactor: 2,
				isMobile: true,
				hasTouch: true,
			});
			await page.setUserAgent(
				"Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1",
			);
		} else {
			await page.setViewport({
				width: 1280,
				height: 800,
				deviceScaleFactor: 1.5,
			});
		}

		await page.goto(targetUrl, {
			waitUntil: "networkidle2",
			timeout: 15_000,
		}).catch(async () => {
			// Fallback if a page keeps long-polling connections open
			await page.goto(targetUrl, { waitUntil: "domcontentloaded", timeout: 10_000 });
		});

		await new Promise((r) => setTimeout(r, 450));

		const raw = await page.screenshot({
			type: "webp",
			quality: 82,
		});
		const bytes = raw instanceof Uint8Array ? raw : new Uint8Array(raw as ArrayBuffer);
		return { body: bytes, contentType: "image/webp" };
	} catch (err) {
		return { error: `browser:${err instanceof Error ? err.message : String(err)}` };
	} finally {
		if (browser) {
			try {
				await browser.close();
			} catch {
				// ignore
			}
		}
	}
}

async function getOrCaptureScreenshot(
	env: Env,
	targetUrl: string,
	device: DeviceMode,
	forceRefresh = false,
): Promise<
	| {
			body: ArrayBuffer | Uint8Array | ReadableStream;
			contentType: string;
			capturedAt: string;
			cacheStatus: "HIT-R2" | "MISS-CAPTURED";
	  }
	| { error: string }
> {
	const key = await hashKey(targetUrl, device);

	const readFromR2 = async () => {
		if (!env.PREVIEWS_BUCKET) return null;
		try {
			const obj = await env.PREVIEWS_BUCKET.get(key);
			if (obj) {
				const capturedAt = obj.customMetadata?.capturedAt || obj.uploaded.toISOString();
				const age = Date.now() - Date.parse(capturedAt);
				if (!Number.isNaN(age) && age < TTL_MS) {
					return {
						body: obj.body,
						contentType: obj.httpMetadata?.contentType || "image/webp",
						capturedAt,
						cacheStatus: "HIT-R2" as const,
					};
				}
			}
		} catch {
			// ignore
		}
		return null;
	};

	if (!forceRefresh) {
		const hit = await readFromR2();
		if (hit) return hit;
	}

	// Reintento con backoff por si Browser Rendering alcanza el límite de sesiones concurrentes
	let fresh = await captureFreshScreenshot(env, targetUrl, device);
	if ("error" in fresh) {
		for (const waitMs of [1500, 2800]) {
			await new Promise((r) => setTimeout(r, waitMs));
			if (!forceRefresh) {
				const hitAfterWait = await readFromR2();
				if (hitAfterWait) return hitAfterWait;
			}
			fresh = await captureFreshScreenshot(env, targetUrl, device);
			if (!("error" in fresh)) break;
		}
	}
	if ("error" in fresh) return fresh;

	const capturedAt = new Date().toISOString();
	if (env.PREVIEWS_BUCKET) {
		try {
			await env.PREVIEWS_BUCKET.put(key, fresh.body, {
				httpMetadata: {
					contentType: fresh.contentType,
					cacheControl: "public, max-age=86400, stale-while-revalidate=604800",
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

		if (pathname === "/api/screenshot" && (request.method === "GET" || request.method === "HEAD")) {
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
			if ("error" in result) {
				return Response.json(
					{ error: "No se pudo capturar la web", detail: result.error },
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
