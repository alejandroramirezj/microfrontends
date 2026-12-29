import router from "./index";

const PAGES_HUB_URL = "https://microfrontends-hub.pages.dev";

interface RouterEnv {
	ASSETS?: Fetcher;
	[key: string]: unknown;
}

const CORS_HEADERS: Record<string, string> = {
	"access-control-allow-origin": "*",
	"access-control-allow-methods": "GET, POST, OPTIONS",
	"access-control-allow-headers": "Content-Type, Accept",
	"cross-origin-resource-policy": "cross-origin",
	"x-content-type-options": "nosniff",
};

function withCorsHeaders(res: Response): Response {
	if (res.status === 101) return res;
	const headers = new Headers(res.headers);
	for (const [key, value] of Object.entries(CORS_HEADERS)) {
		headers.set(key, value);
	}
	return new Response(res.body, {
		status: res.status,
		statusText: res.statusText,
		headers,
	});
}

export default {
	async fetch(
		request: Request,
		env: RouterEnv,
		ctx: ExecutionContext,
	): Promise<Response> {
		if (request.method === "OPTIONS") {
			return new Response(null, { status: 204, headers: CORS_HEADERS });
		}

		const url = new URL(request.url);

		if (url.pathname === "/" || url.pathname === "") {
			return Response.redirect(PAGES_HUB_URL, 302);
		}

		if (url.pathname === "/embed.js" && env.ASSETS) {
			const assetRes = await env.ASSETS.fetch(request);
			const headers = new Headers(assetRes.headers);
			headers.set("access-control-allow-origin", "*");
			headers.set("cross-origin-resource-policy", "cross-origin");
			headers.set("x-content-type-options", "nosniff");
			headers.set("content-type", "application/javascript; charset=utf-8");
			headers.set("cache-control", "public, max-age=300");
			return new Response(assetRes.body, {
				status: assetRes.status,
				headers,
			});
		}

		const res = await (router as ExportedHandler<RouterEnv>).fetch!(
			request,
			env,
			ctx,
		);
		return withCorsHeaders(res);
	},
} satisfies ExportedHandler<RouterEnv>;
