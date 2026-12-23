import {
	type IndexedRecipe,
	type RawRecipeRow,
	type RecipeCardItem,
	indexRecipeRow,
	normalize,
	searchRecipesDeterministic,
	toPublicCard,
} from "./search";

export interface Env {
	ASSETS: Fetcher;
	RECETAS_DB: D1Database;
	RECETAS_MEDIA: R2Bucket;
	AI: Ai;
}

const CORS_HEADERS: Record<string, string> = {
	"Access-Control-Allow-Origin": "*",
	"Access-Control-Allow-Methods": "GET, POST, OPTIONS",
	"Access-Control-Allow-Headers": "Content-Type",
};

const SELECT_COLS = `id, slug, title, cover_image, category, servings, prep_minutes, cook_minutes, ingredients, steps`;
const AI_MODEL = "@cf/meta/llama-3.3-70b-instruct-fp8-fast";

// In-isolate 5-minute catalog cache so D1 is barely touched and queries run in <10ms
let cachedCatalog: { items: IndexedRecipe[]; expiresAt: number } | null = null;

async function getCatalog(db: D1Database): Promise<IndexedRecipe[]> {
	const now = Date.now();
	if (cachedCatalog && now < cachedCatalog.expiresAt) {
		return cachedCatalog.items;
	}
	const result = await db
		.prepare(
			`SELECT ${SELECT_COLS} FROM recipes WHERE published = 1 AND cover_image IS NOT NULL AND cover_image != '' ORDER BY created_at DESC`,
		)
		.all<RawRecipeRow>();

	const items = (result.results ?? []).map(indexRecipeRow);
	cachedCatalog = { items, expiresAt: now + 5 * 60 * 1000 };
	return items;
}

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

async function aiPickRealRecipes(
	query: string,
	catalog: IndexedRecipe[],
	lang: "es" | "en",
	env: Env,
): Promise<{ message: string; recipes: RecipeCardItem[]; matched: boolean } | null> {
	const compactList = catalog
		.slice(0, 90)
		.map(
			(r) =>
				`${r.id} | ${r.title} (${r.category}${r.timeLabel ? `, ${r.timeLabel}` : ""})`,
		)
		.join("\n");

	const byId = new Map(catalog.map((r) => [r.id, r]));

	const systemPrompt =
		lang === "en"
			? `You are Pati from recetaspati.com helping a visitor pick up to 3 REAL recipes from the catalog below.
STRICT RULES:
- Return ONLY valid JSON: {"matched": boolean, "ids": ["id1","id2","id3"], "message": "1 short warm sentence in English"}
- You may ONLY return IDs that appear verbatim in the CATALOG below. NEVER invent recipes.
- If no recipe matches the user's request, set "matched": false, pick 3 great alternative IDs from the catalog, and say honestly in "message" that you don't have that exact recipe yet but suggest these 3 instead.

CATALOG:
${compactList}`
			: `Eres Pati de recetaspati.com ayudando a elegir hasta 3 recetas REALES del catálogo de abajo.
REGLAS ESTRICTAS:
- Devuelve ÚNICAMENTE JSON válido: {"matched": boolean, "ids": ["id1","id2","id3"], "message": "1 frase corta y cercana en español"}
- SOLO puedes devolver IDs que aparezcan literalmente en el CATÁLOGO de abajo. PROHIBIDO inventar recetas.
- Si ninguna receta encaja con lo pedido, pon "matched": false, elige 3 alternativas reales del catálogo y di con naturalidad en "message" que todavía no tienes esa receta exacta pero propones estas 3.

CATÁLOGO:
${compactList}`;

	try {
		const res = (await env.AI.run(
			AI_MODEL as Parameters<Ai["run"]>[0],
			{
				messages: [
					{ role: "system", content: systemPrompt },
					{ role: "user", content: query },
				],
				temperature: 0.1,
				max_tokens: 180,
			} as Parameters<Ai["run"]>[1],
		)) as { response?: string };

		const raw = typeof res?.response === "string" ? res.response : "";
		const jsonMatch = raw.match(/\{[\s\S]*\}/);
		if (!jsonMatch) return null;

		const parsed = JSON.parse(jsonMatch[0]) as {
			matched?: boolean;
			ids?: unknown[];
			message?: string;
		};

		const picked: RecipeCardItem[] = [];
		const seen = new Set<string>();
		if (Array.isArray(parsed.ids)) {
			for (const rawId of parsed.ids) {
				const id = String(rawId);
				const found = byId.get(id);
				if (found && !seen.has(id)) {
					seen.add(id);
					picked.push(toPublicCard(found));
				}
				if (picked.length >= 3) break;
			}
		}
		if (picked.length === 0) return null;

		return {
			matched: Boolean(parsed.matched),
			recipes: picked,
			message:
				typeof parsed.message === "string" && parsed.message.trim()
					? parsed.message.trim()
					: lang === "en"
						? "Here are 3 recipes from recetaspati.com:"
						: "Aquí tienes 3 recetas de recetaspati.com:",
		};
	} catch {
		return null;
	}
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
		if (pathname === "/recetaspati-ask") pathname = "/";
		else if (pathname.startsWith("/recetaspati-ask/")) {
			pathname = pathname.slice("/recetaspati-ask".length);
		}

		if (pathname === "/health") {
			return Response.json(
				{ ok: true, service: "mfe-recetaspati-ask" },
				{ headers: CORS_HEADERS },
			);
		}

		// Serve real recipe cover images from R2
		if (pathname.startsWith("/api/media/")) {
			const key = decodeURIComponent(pathname.slice("/api/media/".length));
			if (!key || key.includes("..")) {
				return new Response("Bad key", { status: 400, headers: CORS_HEADERS });
			}
			const obj = await env.RECETAS_MEDIA.get(key);
			if (!obj) {
				return new Response("Not found", { status: 404, headers: CORS_HEADERS });
			}
			const headers = new Headers(CORS_HEADERS);
			obj.writeHttpMetadata(headers);
			headers.set("Cache-Control", "public, max-age=86400, immutable");
			return new Response(obj.body, { headers });
		}

		if (pathname === "/api/ask" && request.method === "POST") {
			let body: { query?: string; lang?: string };
			try {
				body = (await request.json()) as { query?: string; lang?: string };
			} catch {
				return Response.json(
					{ error: "JSON inválido" },
					{ status: 400, headers: CORS_HEADERS },
				);
			}

			const query =
				typeof body.query === "string" ? body.query.trim().slice(0, 240) : "";
			if (!query) {
				return Response.json(
					{ error: "Escribe qué te apetece cocinar" },
					{ status: 400, headers: CORS_HEADERS },
				);
			}

			const lang: "es" | "en" = body.lang?.toLowerCase().startsWith("en")
				? "en"
				: "es";

			const catalog = await getCatalog(env.RECETAS_DB);
			if (catalog.length === 0) {
				return Response.json(
					{ error: "No hay recetas disponibles" },
					{ status: 503, headers: CORS_HEADERS },
				);
			}

			// 1. ZERO-NEURON FAST PATH: deterministic culinary search over D1 catalog (< 15ms, 0 €)
			const det = searchRecipesDeterministic(query, catalog, lang);
			if (det.confident) {
				return Response.json(
					{
						engine: "d1-search",
						totalCatalog: catalog.length,
						message: det.message,
						recipes: det.recipes,
					},
					{ headers: CORS_HEADERS },
				);
			}

			// 2. EDGE CACHE + AI ID-SELECTOR PATH (only for ambiguous/unmatched queries, 0 hallucinations)
			const cache = caches.default;
			const cacheKey = new Request(
				`https://mfe-recetaspati-ask.cache.local/v1/${lang}/${normalize(query).replace(/\s+/g, "-").slice(0, 100)}`,
				{ method: "GET" },
			);
			const cached = await cache.match(cacheKey);
			if (cached) {
				return withCors(cached);
			}

			const aiPicked = await aiPickRealRecipes(query, catalog, lang, env);
			const payload = aiPicked
				? {
						engine: aiPicked.matched ? "ai-selector" : "ai-fallback",
						totalCatalog: catalog.length,
						message: aiPicked.message,
						recipes: aiPicked.recipes,
					}
				: {
						engine: "d1-fallback",
						totalCatalog: catalog.length,
						message: det.message,
						recipes: det.recipes,
					};

			const res = Response.json(payload, {
				headers: {
					...CORS_HEADERS,
					"Cache-Control": "public, max-age=3600",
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
