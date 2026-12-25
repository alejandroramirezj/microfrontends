import puppeteer from "@cloudflare/puppeteer";

interface Env {
	ASSETS: Fetcher;
	PREVIEWS_BUCKET?: R2Bucket;
	BROWSER?: Fetcher;
	SITE_PREVIEW_SECRET?: string;
}

type DeviceMode = "desktop" | "mobile";
type PreviewView = "landing" | "product";

const PRODUCT_PREVIEW_HOSTS = new Set([
	"arcilla.pages.dev",
	"regalos.pages.dev",
]);

const PRODUCT_CRON_SITES = [
	"https://arcilla.pages.dev",
	"https://regalos.pages.dev",
];

function isProductPreviewHost(targetUrl: string): boolean {
	try {
		return PRODUCT_PREVIEW_HOSTS.has(new URL(targetUrl).hostname.toLowerCase());
	} catch {
		return false;
	}
}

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
	arcilla: "https://arcilla.pages.dev",
	microfrontends: "https://microfrontends-hub.pages.dev",
	sideprojects: "https://sideprojects.pages.dev",
	projects: "https://projects-hub-2as.pages.dev",
	"solar-pack": "https://solar-pack.pages.dev",
	inktasks: "https://inktasks.pages.dev",
	simplyhabit: "https://simplyhabit.pages.dev",
	onemessage: "https://onemessage.pages.dev",
	viajes: "https://viajes-22u.pages.dev",
	wormi: "https://wormi.pages.dev",
	laboratorio: "https://laboratorio-alejandro.pages.dev",
	laura32: "https://laura32.pages.dev",
	cvanimado: "https://cvanimado.pages.dev",
	porfolio: "https://alejandro-porfolio.pages.dev",
	"clevergy-cards": "https://clevergy-cards.pages.dev",
	"clevergy-game": "https://clevergy-game.pages.dev",
};

const CRON_SITES = [
	"https://recetaspati.com",
	"https://porfolio.recetaspati.com",
	"https://alerami.com/es/",
	"https://perretex.com",
	"https://regalos.pages.dev",
	"https://arcilla.pages.dev",
	"https://microfrontends-hub.pages.dev",
	"https://sideprojects.pages.dev",
	"https://projects-hub-2as.pages.dev",
	"https://shrek-atn.pages.dev",
	"https://bombardino1.pages.dev",
	"https://blurgy.pages.dev",
	"https://docs.clever.gy/playground",
	"https://clevergy-game.pages.dev",
	"https://clevergy-cards.pages.dev",
	"https://solar-pack.pages.dev",
	"https://inktasks.pages.dev",
	"https://simplyhabit.pages.dev",
	"https://onemessage.pages.dev",
	"https://viajes-22u.pages.dev",
	"https://universitaurio.pages.dev",
	"https://wormi.pages.dev",
	"https://laboratorio-alejandro.pages.dev",
	"https://laura32.pages.dev",
	"https://cvanimado.pages.dev",
	"https://alejandro-porfolio.pages.dev",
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
	const candidate =
		aliasHit ?? (/^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`);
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

async function hashKey(
	url: string,
	device: DeviceMode,
	view: PreviewView = "landing",
): Promise<string> {
	const data = new TextEncoder().encode(`${url}|${device}`);
	const digest = await crypto.subtle.digest("SHA-256", data);
	const hex = Array.from(new Uint8Array(digest))
		.slice(0, 10)
		.map((b) => b.toString(16).padStart(2, "0"))
		.join("");
	return view === "product"
		? `site-preview/v2/${hex}-product-${device}.webp`
		: `site-preview/v2/${hex}-${device}.webp`;
}

async function waitForPageReady(
	page: Awaited<ReturnType<Awaited<ReturnType<typeof puppeteer.launch>>["newPage"]>>,
): Promise<void> {
	await page
		.evaluate(async () => {
			const MAX_WAIT_MS = 7500;
			const start = Date.now();

			const collectDeep = (root: Document | ShadowRoot): Element[] => {
				const out: Element[] = [];
				const walk = (node: Document | ShadowRoot) => {
					const els = node.querySelectorAll("*");
					for (const el of els) {
						out.push(el);
						if (el.shadowRoot) {
							walk(el.shadowRoot);
						}
					}
				};
				walk(root);
				return out;
			};

			const isNearViewport = (el: Element): boolean => {
				const rect = el.getBoundingClientRect();
				return (
					rect.width > 0 &&
					rect.height > 0 &&
					rect.top < window.innerHeight * 1.4 &&
					rect.bottom > -100
				);
			};

			// 1. Wait for web fonts
			if (document.fonts?.ready) {
				await Promise.race([
					document.fonts.ready,
					new Promise((r) => setTimeout(r, 2500)),
				]);
			}

			// 2. Poll until visible <mfe-widget> shadow roots and visible images are settled
			while (Date.now() - start < MAX_WAIT_MS) {
				const all = collectDeep(document);

				const pendingWidgets = all.filter((el) => {
					if (el.tagName.toLowerCase() !== "mfe-widget") return false;
					if (!isNearViewport(el)) return false;
					const sr = el.shadowRoot;
					if (!sr || sr.children.length === 0) return true;
					const text = (sr.textContent || "").trim();
					if (/cargando|loading/i.test(text) && text.length < 40) return true;
					return false;
				});

				const pendingImages = all.filter((el) => {
					if (el.tagName.toLowerCase() !== "img") return false;
					const img = el as HTMLImageElement;
					if (!img.src && !img.currentSrc) return false;
					if (!isNearViewport(img)) return false;
					return !img.complete;
				});

				if (pendingWidgets.length === 0 && pendingImages.length === 0) {
					break;
				}
				await new Promise((r) => setTimeout(r, 250));
			}

			// 3. Best-effort image decode for visible images (including inside Shadow DOM)
			const visibleImgs = collectDeep(document).filter((el): el is HTMLImageElement => {
				if (el.tagName.toLowerCase() !== "img") return false;
				return isNearViewport(el) && Boolean((el as HTMLImageElement).currentSrc);
			});
			await Promise.race([
				Promise.allSettled(visibleImgs.map((img) => img.decode?.())),
				new Promise((r) => setTimeout(r, 1200)),
			]);

			// 4. Two animation frames so charts/canvas/transitions finish painting
			await new Promise((r) =>
				requestAnimationFrame(() => requestAnimationFrame(r)),
			);
		})
		.catch(() => {
			// Best-effort readiness check; never fail capture because of page evaluation
		});

	await new Promise((r) => setTimeout(r, 800));
}

async function captureFreshScreenshot(
	env: Env,
	targetUrl: string,
	device: DeviceMode,
	view: PreviewView = "landing",
): Promise<{ body: ArrayBuffer | Uint8Array; contentType: string } | { error: string }> {
	if (!env.BROWSER) {
		return { error: "BROWSER binding not configured" };
	}

	let browser: Awaited<ReturnType<typeof puppeteer.launch>> | null = null;
	try {
		browser = await puppeteer.launch(env.BROWSER);
		const page = await browser.newPage();

		if (
			view === "product" &&
			isProductPreviewHost(targetUrl) &&
			env.SITE_PREVIEW_SECRET?.trim()
		) {
			await page.setExtraHTTPHeaders({
				"X-Site-Preview-Secret": env.SITE_PREVIEW_SECRET.trim(),
			});
			const host = new URL(targetUrl).hostname.toLowerCase();
			if (host === "regalos.pages.dev") {
				await page.evaluateOnNewDocument(() => {
					try {
						localStorage.setItem("mimo-entered", "1");
						localStorage.setItem("mimo-stories-seen", "1");
					} catch {
						// ignore
					}
				});
			}
		}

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

		await page
			.goto(targetUrl, {
				waitUntil: "networkidle0",
				timeout: 20_000,
			})
			.catch(async () => {
				await page
					.goto(targetUrl, { waitUntil: "networkidle2", timeout: 12_000 })
					.catch(async () => {
						await page.goto(targetUrl, {
							waitUntil: "load",
							timeout: 10_000,
						});
					});
			});

		await waitForPageReady(page);

		const raw = await page.screenshot({
			type: "webp",
			quality: 82,
		});
		const bytes =
			raw instanceof Uint8Array ? raw : new Uint8Array(raw as ArrayBuffer);
		return { body: bytes, contentType: "image/webp" };
	} catch (err) {
		return {
			error: `browser:${err instanceof Error ? err.message : String(err)}`,
		};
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
	view: PreviewView = "landing",
): Promise<
	| {
			body: ArrayBuffer | Uint8Array | ReadableStream;
			contentType: string;
			capturedAt: string;
			cacheStatus: "HIT-R2" | "MISS-CAPTURED";
	  }
	| { error: string }
> {
	const key = await hashKey(targetUrl, device, view);

	const readFromR2 = async () => {
		if (!env.PREVIEWS_BUCKET) return null;
		try {
			const obj = await env.PREVIEWS_BUCKET.get(key);
			if (obj) {
				const capturedAt =
					obj.customMetadata?.capturedAt || obj.uploaded.toISOString();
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
	let fresh = await captureFreshScreenshot(env, targetUrl, device, view);
	if ("error" in fresh) {
		for (const waitMs of [1500, 2800]) {
			await new Promise((r) => setTimeout(r, waitMs));
			if (!forceRefresh) {
				const hitAfterWait = await readFromR2();
				if (hitAfterWait) return hitAfterWait;
			}
			fresh = await captureFreshScreenshot(env, targetUrl, device, view);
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
					view,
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

		if (
			pathname === "/api/screenshot" &&
			(request.method === "GET" || request.method === "HEAD")
		) {
			const targetUrl = normalizeTargetUrl(url.searchParams.get("url"));
			if (!targetUrl) {
				return Response.json(
					{ error: "URL inválida o no permitida" },
					{ status: 400, headers: CORS_HEADERS },
				);
			}
			const device: DeviceMode =
				url.searchParams.get("device") === "mobile" ? "mobile" : "desktop";
			const requestedView: PreviewView =
				url.searchParams.get("view") === "product" ? "product" : "landing";
			const view: PreviewView =
				requestedView === "product" && isProductPreviewHost(targetUrl)
					? "product"
					: "landing";
			const forceRefresh = url.searchParams.get("refresh") === "1";

			const cache = caches.default;
			const canonicalCacheUrl = new URL(url.toString());
			canonicalCacheUrl.searchParams.delete("refresh");
			canonicalCacheUrl.searchParams.set("_cv", "3");
			const cacheKey = new Request(canonicalCacheUrl.toString(), {
				method: "GET",
			});
			if (!forceRefresh) {
				const edgeCached = await cache.match(cacheKey);
				if (edgeCached) return withCors(edgeCached);
			}

			const result = await getOrCaptureScreenshot(
				env,
				targetUrl,
				device,
				forceRefresh,
				view,
			);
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
					"Cache-Control": "public, max-age=300, s-maxage=3600",
					"X-Preview-Cache": result.cacheStatus,
					"X-Captured-At": result.capturedAt,
				},
			});

			ctx.waitUntil(cache.put(cacheKey, response.clone()));
			return response;
		}

		const assetUrl = new URL(request.url);
		assetUrl.pathname = pathname;
		const assetRes = await env.ASSETS.fetch(new Request(assetUrl, request));
		return withCors(assetRes);
	},

	async scheduled(
		_controller: ScheduledController,
		env: Env,
		ctx: ExecutionContext,
	) {
		ctx.waitUntil(
			(async () => {
				for (const site of CRON_SITES) {
					await getOrCaptureScreenshot(env, site, "desktop", true, "landing");
					await getOrCaptureScreenshot(env, site, "mobile", true, "landing");
				}
				for (const site of PRODUCT_CRON_SITES) {
					await getOrCaptureScreenshot(env, site, "desktop", true, "product");
					await getOrCaptureScreenshot(env, site, "mobile", true, "product");
				}
			})(),
		);
	},
};
