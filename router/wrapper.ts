import router from "./index";

const PAGES_HUB_URL = "https://microfrontends-hub.pages.dev";

const CORS_HEADERS: Record<string, string> = {
	"Access-Control-Allow-Origin": "*",
	"Access-Control-Allow-Methods": "GET, POST, OPTIONS",
	"Access-Control-Allow-Headers": "Content-Type, Accept",
	"Cross-Origin-Resource-Policy": "cross-origin",
	"X-Content-Type-Options": "nosniff",
};

interface RouterEnv {
	ASSETS?: Fetcher;
	[key: string]: unknown;
}

function withCors(res: Response): Response {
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
		const url = new URL(request.url);

		if (request.method === "OPTIONS") {
			return new Response(null, { status: 204, headers: CORS_HEADERS });
		}

		if (url.pathname === "/" || url.pathname === "") {
			return withCors(Response.redirect(PAGES_HUB_URL, 302));
		}

		if (url.pathname === "/embed.js" && env.ASSETS) {
			const assetRes = await env.ASSETS.fetch(request);
			const headers = new Headers(assetRes.headers);
			headers.set("content-type", "application/javascript; charset=utf-8");
			headers.set("cache-control", "public, max-age=300");
			return withCors(
				new Response(assetRes.body, {
					status: assetRes.status,
					headers,
				}),
			);
		}

		const upstream = await (
			router as ExportedHandler<RouterEnv>
		).fetch!(request as Request<unknown, IncomingRequestCfProperties>, env, ctx);
		return withCors(upstream);
	},
} satisfies ExportedHandler<RouterEnv>;
