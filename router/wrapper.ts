import router from "./index";

interface RouterEnv {
	ASSETS?: Fetcher;
	[key: string]: unknown;
}

export default {
	async fetch(
		request: Request,
		env: RouterEnv,
		ctx: ExecutionContext,
	): Promise<Response> {
		const url = new URL(request.url);

		if (url.pathname === "/embed.js" && env.ASSETS) {
			const assetRes = await env.ASSETS.fetch(request);
			const headers = new Headers(assetRes.headers);
			headers.set("access-control-allow-origin", "*");
			headers.set("content-type", "application/javascript; charset=utf-8");
			headers.set("cache-control", "public, max-age=300");
			return new Response(assetRes.body, {
				status: assetRes.status,
				headers,
			});
		}

		return (router as ExportedHandler<RouterEnv>).fetch!(request, env, ctx);
	},
} satisfies ExportedHandler<RouterEnv>;
