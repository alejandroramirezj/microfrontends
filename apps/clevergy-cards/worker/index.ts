export interface Env {
	ASSETS: Fetcher;
}

export default {
	async fetch(request: Request, env: Env): Promise<Response> {
		const url = new URL(request.url);

		if (url.pathname === "/health") {
			return Response.json({ status: "ok", worker: "mfe-clevergy-cards" });
		}

		if (url.pathname === "/widget.js") {
			const assetRes = await env.ASSETS.fetch(request);
			const headers = new Headers(assetRes.headers);
			headers.set("access-control-allow-origin", "*");
			headers.set("content-type", "application/javascript; charset=utf-8");
			headers.set("cache-control", "public, max-age=300");
			headers.set("x-content-type-options", "nosniff");
			return new Response(assetRes.body, {
				status: assetRes.status,
				headers,
			});
		}

		return env.ASSETS.fetch(request);
	},
} satisfies ExportedHandler<Env>;
