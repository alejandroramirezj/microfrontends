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
	ingredients: string | null;
	steps: string | null;
}

interface ParsedIngredient {
	name: string;
	quantity?: string;
}

interface ParsedStep {
	title?: string;
	body: string;
	imagePath?: string;
}

const CORS_HEADERS = {
	"access-control-allow-origin": "*",
	"cache-control": "no-store",
};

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

function parseIngredients(raw: string | null): ParsedIngredient[] {
	if (!raw) return [];
	try {
		const parsed = JSON.parse(raw) as unknown;
		if (!Array.isArray(parsed)) return [];
		return parsed
			.map((item) => {
				if (typeof item === "string") return { name: item.trim() };
				if (item && typeof item === "object") {
					const obj = item as { name?: unknown; quantity?: unknown };
					const name = typeof obj.name === "string" ? obj.name.trim() : "";
					const quantity =
						typeof obj.quantity === "string" ? obj.quantity.trim() : undefined;
					if (name) return { name, quantity: quantity || undefined };
				}
				return null;
			})
			.filter((x): x is ParsedIngredient => x !== null);
	} catch {
		return [];
	}
}

function parseSteps(raw: string | null): ParsedStep[] {
	if (!raw) return [];
	try {
		const parsed = JSON.parse(raw) as unknown;
		if (!Array.isArray(parsed)) return [];
		return parsed
			.map((item) => {
				if (typeof item === "string") return { body: item.trim() };
				if (item && typeof item === "object") {
					const obj = item as {
						title?: unknown;
						body?: unknown;
						text?: unknown;
						image?: unknown;
						image_url?: unknown;
					};
					const body =
						typeof obj.body === "string"
							? obj.body.trim()
							: typeof obj.text === "string"
								? obj.text.trim()
								: "";
					const title =
						typeof obj.title === "string" ? obj.title.trim() : undefined;
					const rawImg =
						typeof obj.image === "string"
							? obj.image.trim()
							: typeof obj.image_url === "string"
								? obj.image_url.trim()
								: "";
					const imagePath = rawImg
						? rawImg.startsWith("http")
							? rawImg
							: `api/media/${toR2Key(rawImg)}`
						: undefined;
					if (body) return { title: title || undefined, body, imagePath };
				}
				return null;
			})
			.filter((x): x is ParsedStep => x !== null);
	} catch {
		return [];
	}
}

function serializeRecipe(row: RecipeRow) {
	const r2Key = row.cover_image ? toR2Key(row.cover_image) : "";
	const isExternal = row.cover_image?.startsWith("http");

	return {
		id: row.id,
		slug: row.slug,
		title: row.title,
		category: row.category?.trim() || "Receta",
		timeLabel: formatTotalTime(row.prep_minutes, row.cook_minutes),
		servings: row.servings,
		imagePath: isExternal ? row.cover_image : `api/media/${r2Key}`,
		recipeUrl: `https://recetaspati.com/receta/${row.slug}`,
		ingredients: parseIngredients(row.ingredients),
		steps: parseSteps(row.steps),
	};
}

const SELECT_COLS = `id, slug, title, cover_image, category, servings, prep_minutes, cook_minutes, ingredients, steps`;

export default {
	async fetch(request: Request, env: Env): Promise<Response> {
		const url = new URL(request.url);

		if (url.pathname === "/health") {
			return Response.json({ status: "ok", worker: "mfe-recetaspati" });
		}

		if (url.pathname === "/api/random") {
			try {
				const exclude = url.searchParams.get("exclude")?.trim() || "";
				const category = url.searchParams.get("category")?.trim() || "";

				const conditions = [
					"published = 1",
					"cover_image IS NOT NULL",
					"cover_image != ''",
				];
				const bindings: string[] = [];

				if (exclude) {
					conditions.push("id != ?");
					bindings.push(exclude);
				}
				if (category) {
					conditions.push("LOWER(category) LIKE ?");
					bindings.push(`%${category.toLowerCase()}%`);
				}

				const sql = `SELECT ${SELECT_COLS} FROM recipes WHERE ${conditions.join(" AND ")} ORDER BY RANDOM() LIMIT 1`;
				const row = await env.RECETAS_DB.prepare(sql)
					.bind(...bindings)
					.first<RecipeRow>();

				if (!row) {
					return Response.json(
						{ error: "No se encontraron recetas" },
						{ status: 404, headers: CORS_HEADERS },
					);
				}

				return Response.json(serializeRecipe(row), { headers: CORS_HEADERS });
			} catch (err) {
				console.error(
					JSON.stringify({
						event: "recetaspati_random_error",
						message: err instanceof Error ? err.message : String(err),
					}),
				);
				return Response.json(
					{ error: "Error consultando recetas" },
					{ status: 502, headers: CORS_HEADERS },
				);
			}
		}

		if (url.pathname === "/api/recipes") {
			try {
				const slug = url.searchParams.get("slug")?.trim() || "";
				const slugsRaw = url.searchParams.get("slugs")?.trim() || "";
				const query = (
					url.searchParams.get("query") ||
					url.searchParams.get("q") ||
					""
				).trim();
				const category = url.searchParams.get("category")?.trim() || "";
				const limit = Math.min(
					20,
					Math.max(1, Number(url.searchParams.get("limit") || 10) || 10),
				);

				if (slug) {
					const row = await env.RECETAS_DB.prepare(
						`SELECT ${SELECT_COLS} FROM recipes WHERE published = 1 AND slug = ? LIMIT 1`,
					)
						.bind(slug)
						.first<RecipeRow>();
					return Response.json(
						{ recipes: row ? [serializeRecipe(row)] : [] },
						{ headers: CORS_HEADERS },
					);
				}

				if (slugsRaw) {
					const slugs = slugsRaw
						.split(",")
						.map((s) => s.trim())
						.filter(Boolean)
						.slice(0, 20);

					if (slugs.length === 0) {
						return Response.json({ recipes: [] }, { headers: CORS_HEADERS });
					}

					const placeholders = slugs.map(() => "?").join(",");
					const res = await env.RECETAS_DB.prepare(
						`SELECT ${SELECT_COLS} FROM recipes WHERE published = 1 AND slug IN (${placeholders})`,
					)
						.bind(...slugs)
						.all<RecipeRow>();

					const bySlug = new Map(
						(res.results ?? []).map((r) => [r.slug, serializeRecipe(r)]),
					);
					const ordered = slugs
						.map((s) => bySlug.get(s))
						.filter((r): r is ReturnType<typeof serializeRecipe> => Boolean(r));

					return Response.json({ recipes: ordered }, { headers: CORS_HEADERS });
				}

				const conditions = [
					"published = 1",
					"cover_image IS NOT NULL",
					"cover_image != ''",
				];
				const bindings: (string | number)[] = [];

				if (category) {
					conditions.push("LOWER(category) LIKE ?");
					bindings.push(`%${category.toLowerCase()}%`);
				}

				if (query) {
					const stopWords = new Set([
						"para",
						"con",
						"sin",
						"una",
						"uno",
						"algo",
						"receta",
						"recetas",
						"que",
						"del",
						"las",
						"los",
					]);
					const tokens = query
						.toLowerCase()
						.split(/\s+/)
						.map((t) => t.replace(/[^\p{L}\p{N}-]/gu, ""))
						.filter((t) => t.length >= 2 && !stopWords.has(t))
						.slice(0, 5);

					for (const token of tokens) {
						conditions.push(
							"(LOWER(title) LIKE ? OR LOWER(ingredients) LIKE ? OR LOWER(category) LIKE ? OR LOWER(COALESCE(description, '')) LIKE ?)",
						);
						const like = `%${token}%`;
						bindings.push(like, like, like, like);
					}
				}

				bindings.push(limit);
				const sql = `SELECT ${SELECT_COLS} FROM recipes WHERE ${conditions.join(" AND ")} ORDER BY featured DESC, created_at DESC LIMIT ?`;
				const res = await env.RECETAS_DB.prepare(sql)
					.bind(...bindings)
					.all<RecipeRow>();

				return Response.json(
					{ recipes: (res.results ?? []).map(serializeRecipe) },
					{ headers: CORS_HEADERS },
				);
			} catch (err) {
				console.error(
					JSON.stringify({
						event: "recetaspati_search_error",
						message: err instanceof Error ? err.message : String(err),
					}),
				);
				return Response.json(
					{ error: "Error buscando recetas" },
					{ status: 502, headers: CORS_HEADERS },
				);
			}
		}

		if (url.pathname.startsWith("/api/media/")) {
			const key = decodeURIComponent(url.pathname.slice("/api/media/".length));
			const isAllowedPrefix =
				key.startsWith("recipe-images/") || key.startsWith("brand/");
			if (!key || key.includes("..") || !isAllowedPrefix) {
				return new Response("Forbidden", { status: 403 });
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
			headers.set("x-content-type-options", "nosniff");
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
