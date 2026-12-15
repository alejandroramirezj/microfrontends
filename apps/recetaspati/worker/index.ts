export interface Env {
	ASSETS: Fetcher;
	RECETAS_DB: D1Database;
	RECETAS_MEDIA: R2Bucket;
}

interface RecipeRow {
	id: string;
	slug: string;
	title: string;
	cover_image: string | null;
	category: string | null;
	servings: number | null;
	prep_minutes: number | null;
	cook_minutes: number | null;
	calories: number | null;
	protein_grams: number | null;
}

function formatTotalTime(prep: number | null, cook: number | null): string | null {
	const total = (prep ?? 0) + (cook ?? 0);
	if (total <= 0) return null;
	if (total >= 60) {
		const hours = Math.floor(total / 60);
		const mins = total % 60;
		return mins > 0 ? `${hours} h ${mins} min` : `${hours} h`;
	}
	return `${total} min`;
}

function toR2Key(coverImage: string): string {
	return coverImage.replace(/^\/+/, "").replace(/^media\//, "");
}

export default {
	async fetch(request: Request, env: Env): Promise<Response> {
		const url = new URL(request.url);

		if (url.pathname === "/health") {
			return Response.json({ status: "ok", worker: "mfe-recetaspati" });
		}

		if (url.pathname === "/api/random") {
			try {
				const exclude = url.searchParams.get("exclude")?.trim() || "";
				const stmt = exclude
					? env.RECETAS_DB.prepare(
							`SELECT id, slug, title, cover_image, category, servings, prep_minutes, cook_minutes, calories, protein_grams
               FROM recipes
               WHERE published = 1 AND cover_image IS NOT NULL AND cover_image != '' AND id != ?
               ORDER BY RANDOM()
               LIMIT 1`,
						).bind(exclude)
					: env.RECETAS_DB.prepare(
							`SELECT id, slug, title, cover_image, category, servings, prep_minutes, cook_minutes, calories, protein_grams
               FROM recipes
               WHERE published = 1 AND cover_image IS NOT NULL AND cover_image != ''
               ORDER BY RANDOM()
               LIMIT 1`,
						);

				const row = await stmt.first<RecipeRow>();
				if (!row) {
					return Response.json(
						{ error: "No hay recetas publicadas" },
						{ status: 404, headers: { "access-control-allow-origin": "*" } },
					);
				}

				const r2Key = row.cover_image ? toR2Key(row.cover_image) : "";
				const isExternal = row.cover_image?.startsWith("http");

				return Response.json(
					{
						id: row.id,
						slug: row.slug,
						title: row.title,
						category: row.category?.trim() || "Receta",
						timeLabel: formatTotalTime(row.prep_minutes, row.cook_minutes),
						servings: row.servings,
						imagePath: isExternal ? row.cover_image : `api/media/${r2Key}`,
						recipeUrl: `https://recetaspati.com/receta/${row.slug}`,
					},
					{
						headers: {
							"cache-control": "no-store",
							"access-control-allow-origin": "*",
						},
					},
				);
			} catch (err) {
				console.error(
					JSON.stringify({
						event: "recetaspati_db_error",
						message: err instanceof Error ? err.message : String(err),
					}),
				);
				return Response.json(
					{ error: "Error consultando recetas" },
					{ status: 502, headers: { "access-control-allow-origin": "*" } },
				);
			}
		}

		if (url.pathname.startsWith("/api/media/")) {
			const key = decodeURIComponent(url.pathname.slice("/api/media/".length));
			if (!key || key.includes("..")) {
				return new Response("Invalid key", { status: 400 });
			}

			const object = await env.RECETAS_MEDIA.get(key);
			if (!object) {
				return new Response("Not found", { status: 404 });
			}

			const headers = new Headers();
			object.writeHttpMetadata(headers);
			headers.set("etag", object.httpEtag);
			headers.set("cache-control", "public, max-age=86400");
			headers.set("access-control-allow-origin", "*");
			return new Response(object.body, { headers });
		}

		if (url.pathname === "/widget.js") {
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

		return env.ASSETS.fetch(request);
	},
} satisfies ExportedHandler<Env>;
