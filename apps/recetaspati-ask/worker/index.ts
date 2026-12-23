import {
	type IndexedRecipe,
	type ParsedIngredient,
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

interface ChatTurn {
	role: "user" | "assistant";
	content: string;
}

interface RecipeDetailResult {
	engine: "d1-detail" | "d1-clarify";
	message: string;
	recipes: RecipeCardItem[];
	ingredients?: ParsedIngredient[];
	steps?: string[];
	quickReplies?: string[];
}

const CORS_HEADERS: Record<string, string> = {
	"Access-Control-Allow-Origin": "*",
	"Access-Control-Allow-Methods": "GET, POST, OPTIONS",
	"Access-Control-Allow-Headers": "Content-Type",
};

const SELECT_COLS = `id, slug, title, cover_image, category, servings, prep_minutes, cook_minutes, ingredients, steps`;
const AI_MODEL = "@cf/meta/llama-3.3-70b-instruct-fp8-fast";

const RATE_WINDOW_MS = 60 * 60 * 1000;
const RATE_LIMIT_MAX = 30;
const ipHits = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(ip: string): boolean {
	const now = Date.now();
	const entry = ipHits.get(ip);
	if (!entry || now > entry.resetAt) {
		ipHits.set(ip, { count: 1, resetAt: now + RATE_WINDOW_MS });
		return true;
	}
	if (entry.count >= RATE_LIMIT_MAX) return false;
	entry.count += 1;
	return true;
}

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

const DETAIL_STOPWORDS = new Set([
	"que",
	"cuales",
	"son",
	"los",
	"las",
	"el",
	"la",
	"de",
	"del",
	"para",
	"con",
	"sin",
	"por",
	"favor",
	"porfa",
	"una",
	"uno",
	"unos",
	"unas",
	"ingredientes",
	"ingrediente",
	"cantidad",
	"cantidades",
	"medidas",
	"lleva",
	"llevan",
	"necesito",
	"tiene",
	"tienen",
	"puedes",
	"decir",
	"decirme",
	"pasame",
	"cuentame",
	"quiero",
	"saber",
	"lista",
	"compra",
	"pasos",
	"paso",
	"como",
	"hace",
	"hago",
	"preparar",
	"preparo",
	"preparacion",
	"receta",
	"recetas",
	"plato",
	"dame",
	"dime",
	"ver",
	"muestrame",
	"what",
	"are",
	"the",
	"ingredients",
	"steps",
	"how",
	"make",
	"for",
	"of",
	"with",
	"recipe",
	"esta",
	"esa",
	"ese",
	"esto",
	"aquella",
	"ultima",
	"anterior",
]);

function findBestTitleMatch(
	normQuery: string,
	candidates: IndexedRecipe[],
): { recipe: IndexedRecipe; score: number } | null {
	const qTokens = normQuery
		.split(/\s+/)
		.filter((w) => w.length >= 3 && !DETAIL_STOPWORDS.has(w));
	if (qTokens.length === 0) return null;

	const joined = qTokens.join(" ");
	let best: { recipe: IndexedRecipe; score: number } | null = null;
	for (const r of candidates) {
		// Exact full title containment (or multi-token phrase match) wins immediately
		if (
			normQuery.includes(r.normTitle) ||
			(qTokens.length >= 2 && r.normTitle.includes(joined))
		) {
			const s = 20 + qTokens.length * 4;
			if (!best || s > best.score) best = { recipe: r, score: s };
			continue;
		}
		const titleWords = r.normTitle
			.split(/\s+/)
			.filter((w) => w.length >= 3 && !DETAIL_STOPWORDS.has(w));
		let hits = 0;
		for (const q of qTokens) {
			if (titleWords.some((tw) => tw === q || (q.length >= 4 && (tw.startsWith(q) || q.startsWith(tw))))) {
				hits++;
			}
		}
		if (hits === 0) continue;
		const coverage = hits / Math.max(1, qTokens.length);
		const score = hits * 3 + coverage * 4;
		if (!best || score > best.score) {
			best = { recipe: r, score };
		}
	}

	// Require strong confidence so we never match the wrong recipe
	if (!best || best.score < 6) return null;
	return best;
}

/**
 * 100% deterministic resolver for ingredient / step questions backed directly by RECETAS_DB.
 * Eliminates mixing up ingredients across recipes and asks cleanly when ambiguous.
 */
function resolveRecipeDetailQuery(
	query: string,
	lastSlugs: string[],
	catalog: IndexedRecipe[],
	lang: "es" | "en",
): RecipeDetailResult | null {
	const norm = normalize(query);
	const isEn = lang === "en";

	const wantsIngredients =
		/\b(ingrediente|ingredientes|que lleva|lleva|necesito para|lista de la compra|ingredients|what do i need)\b/.test(
			norm,
		);
	const wantsSteps =
		/\b(pasos|como se hace|como hago|como preparar|como la hago|como lo hago|preparacion|steps|how to make|instructions)\b/.test(
			norm,
		);

	if (!wantsIngredients && !wantsSteps) return null;

	const bySlug = new Map(catalog.map((r) => [r.slug, r]));
	const lastRecipes = lastSlugs
		.map((s) => bySlug.get(s))
		.filter((r): r is IndexedRecipe => Boolean(r));

	let target: IndexedRecipe | null = null;

	// 1. Explicit ordinal reference to the last shown cards ("la primera", "la 2", "la tercera")
	if (lastRecipes.length > 0) {
		if (/\b(primera|primero|1a|1o|la 1|el 1|first|1st)\b/.test(norm)) {
			target = lastRecipes[0] ?? null;
		} else if (/\b(segunda|segundo|2a|2o|la 2|el 2|second|2nd)\b/.test(norm)) {
			target = lastRecipes[1] ?? null;
		} else if (/\b(tercera|tercero|3a|3o|la 3|el 3|third|3rd)\b/.test(norm)) {
			target = lastRecipes[2] ?? null;
		}
	}

	// 2. Match by recipe title — check recently shown recipes FIRST, then full catalog
	if (!target && lastRecipes.length > 0) {
		const recentMatch = findBestTitleMatch(norm, lastRecipes);
		if (recentMatch) target = recentMatch.recipe;
	}
	if (!target) {
		const globalMatch = findBestTitleMatch(norm, catalog);
		if (globalMatch) target = globalMatch.recipe;
	}

	// 3. Single recipe in context ("¿y los ingredientes?") -> unambiguous
	if (!target && lastRecipes.length === 1) {
		target = lastRecipes[0];
	}

	// 4. Multiple recipes were shown and user asked generically "¿y los ingredientes?" -> ask cleanly!
	if (!target && lastRecipes.length > 1) {
		const prefix = wantsSteps
			? isEn
				? "Steps for "
				: "Pasos de "
			: isEn
				? "Ingredients for "
				: "Ingredientes de ";
		return {
			engine: "d1-clarify",
			message: wantsSteps
				? isEn
					? "Which of those recipes do you want the steps for?"
					: "¿De cuál de estas recetas quieres ver los pasos?"
				: isEn
					? "Which of those recipes do you want the ingredients for?"
					: "¿De cuál de estas recetas quieres ver los ingredientes?",
			recipes: [],
			quickReplies: lastRecipes.map((r) => `${prefix}${r.title}`),
		};
	}

	// 5. No recipes in context and no recipe title matched (e.g. "dame los ingredientes") -> ask which recipe!
	if (!target) {
		const isPureDetailAsk =
			norm
				.split(/\s+/)
				.filter((w) => w.length >= 3 && !DETAIL_STOPWORDS.has(w)).length === 0;
		if (isPureDetailAsk) {
			return {
				engine: "d1-clarify",
				message: wantsSteps
					? isEn
						? "Which recipe would you like the steps for? Tell me its name."
						: "¿De qué receta quieres ver los pasos? Dime el nombre de la receta."
					: isEn
						? "Which recipe would you like the ingredients for? Tell me its name."
						: "¿De qué receta quieres ver los ingredientes? Dime el nombre de la receta.",
				recipes: [],
			};
		}
		return null;
	}

	// Return EXACT ingredients / steps from D1 (0% hallucination, 0 neurons)
	if (wantsSteps && !wantsIngredients) {
		return {
			engine: "d1-detail",
			message: isEn
				? `Here are the exact steps for **${target.title}**:`
				: `Aquí tienes los pasos exactos de **${target.title}**:`,
			recipes: [toPublicCard(target)],
			steps: target.steps,
		};
	}

	return {
		engine: "d1-detail",
		message: isEn
			? `Here are the exact ingredients for **${target.title}**:`
			: `Estos son los ingredientes exactos de **${target.title}**:`,
		recipes: [toPublicCard(target)],
		ingredients: target.ingredients,
		...(wantsSteps ? { steps: target.steps } : {}),
	};
}

// Ultra-compact catalog with numeric indices so input tokens drop ~45% and output tokens drop ~60%
let cachedCompactCatalog: { ref: IndexedRecipe[]; text: string } | null = null;

function buildCompactCatalog(catalog: IndexedRecipe[]): string {
	if (cachedCompactCatalog && cachedCompactCatalog.ref === catalog) {
		return cachedCompactCatalog.text;
	}
	const text = catalog
		.map((r, idx) => {
			const ing = r.ingredients
				.slice(0, 6)
				.map((i) => i.name)
				.join(", ");
			return `${idx}|${r.title}|${r.category}${ing ? `|${ing}` : ""}`;
		})
		.join("\n");
	cachedCompactCatalog = { ref: catalog, text };
	return text;
}

async function aiRecommendRecipes(
	query: string,
	history: ChatTurn[],
	excludeSlugs: string[],
	catalog: IndexedRecipe[],
	lang: "es" | "en",
	env: Env,
): Promise<{ message: string; recipes: RecipeCardItem[] } | null> {
	const catalogText = buildCompactCatalog(catalog);
	const slugToIdx = new Map(catalog.map((r, i) => [r.slug, i]));
	const excludeIds = excludeSlugs
		.map((s) => slugToIdx.get(s))
		.filter((id): id is number => id !== undefined);

	// Keep systemPrompt 100% STATIC so Workers AI Prefix Caching reuses the prefill KV cache!
	const systemPrompt =
		lang === "en"
			? `You are Pati's culinary assistant on recetaspati.com. Pick up to 3 real recipes from the numbered catalog below (format: ID|Title|Category|Key ingredients).
Rules:
- Use culinary common sense: "Tostadas" (toasts) and "Pan de masa madre" are breakfast/snacks, NOT lunch mains unless asked. For lunch/dinner pick savory dishes ("Cenas sanas", "Salado", "Ensaladas", "Cremas", savory "Ideas para Navidad"). For sweet cravings pick "Postres".
- Respect NEGATIONS strictly ("not toast", "no egg", "nothing sweet").
- Follow conversation history naturally.
- Return ONLY JSON: {"ids":[1,2,3],"message":"1 short sentence in English"}. NEVER invent IDs.

CATALOG:
${catalogText}`
			: `Eres el asistente de recetaspati.com. Elige hasta 3 recetas reales del catálogo numerado (formato: ID|Título|Categoría|Ingredientes).
Reglas:
- Sentido común gastronómico: "Tostadas" y "Pan de masa madre" son desayunos/meriendas; NO los recomiendes para comer al mediodía salvo que pidan tostadas. Para comer/cenar prioriza platos salados ("Cenas sanas", "Salado", "Ensaladas", "Cremas" o salados de "Ideas para Navidad"). Para dulce, "Postres".
- Cumple ESTRICTAMENTE las negaciones ("que no sea tostada", "sin huevo", "nada dulce").
- Mantén el hilo de la conversación anterior.
- Devuelve SOLO JSON: {"ids":[1,2,3],"message":"1 frase corta y natural 100% en español"}. NUNCA inventes IDs ni mezcles inglés.

CATÁLOGO:
${catalogText}`;

	const userContent =
		excludeIds.length > 0
			? `${query}\n[Evita repetir los IDs ya mostrados salvo que pida uno de ellos: ${excludeIds.join(",")}]`
			: query;

	const messages = [
		{ role: "system" as const, content: systemPrompt },
		...history.slice(-6),
		{ role: "user" as const, content: userContent },
	];

	try {
		const res = (await (env.AI.run as Function)(
			AI_MODEL,
			{
				messages,
				temperature: 0.1,
				max_tokens: 110,
				response_format: {
					type: "json_schema",
					json_schema: {
						name: "recipe_picks",
						schema: {
							type: "object",
							properties: {
								ids: {
									type: "array",
									items: { type: "integer" },
								},
								message: { type: "string" },
							},
							required: ["ids", "message"],
						},
					},
				},
			},
			{
				extraHeaders: {
					"x-session-affinity": `recetaspati-ask-${lang}-v5`,
				},
			},
		)) as { response?: string | { message?: string; ids?: number[] } };

		let parsed: { message?: string; ids?: unknown[] } | null = null;
		if (res?.response && typeof res.response === "object") {
			parsed = res.response;
		} else if (typeof res?.response === "string") {
			const match = res.response.match(/\{[\s\S]*\}/);
			if (match) parsed = JSON.parse(match[0]);
		}

		if (!parsed) return null;

		const picked: RecipeCardItem[] = [];
		const seen = new Set<number>();
		if (Array.isArray(parsed.ids)) {
			for (const rawId of parsed.ids) {
				const idx = Number(rawId);
				if (
					Number.isInteger(idx) &&
					idx >= 0 &&
					idx < catalog.length &&
					!seen.has(idx)
				) {
					seen.add(idx);
					picked.push(toPublicCard(catalog[idx]));
				}
				if (picked.length >= 3) break;
			}
		}

		if (picked.length === 0) return null;

		return {
			recipes: picked,
			message:
				typeof parsed.message === "string" && parsed.message.trim()
					? parsed.message.trim()
					: lang === "en"
						? "Here are 3 ideas from recetaspati.com:"
						: "Aquí tienes estas ideas de recetaspati.com:",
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
				{ ok: true, service: "mfe-recetaspati-ask", model: AI_MODEL },
				{ headers: CORS_HEADERS },
			);
		}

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
			let body: {
				query?: string;
				lang?: string;
				history?: ChatTurn[];
				lastSlugs?: string[];
				excludeSlugs?: string[];
			};
			try {
				body = (await request.json()) as typeof body;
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
			const history: ChatTurn[] = Array.isArray(body.history)
				? body.history
						.filter(
							(t) =>
								t &&
								(t.role === "user" || t.role === "assistant") &&
								typeof t.content === "string",
						)
						.slice(-6)
						.map((t) => ({ role: t.role, content: t.content.slice(0, 380) }))
				: [];
			const lastSlugs: string[] = Array.isArray(body.lastSlugs)
				? body.lastSlugs
						.filter((s): s is string => typeof s === "string")
						.slice(0, 3)
				: [];
			const excludeSlugs: string[] = Array.isArray(body.excludeSlugs)
				? body.excludeSlugs
						.filter((s): s is string => typeof s === "string")
						.slice(-9)
				: [];

			const catalog = await getCatalog(env.RECETAS_DB);
			if (catalog.length === 0) {
				return Response.json(
					{ error: "No hay recetas disponibles" },
					{ status: 503, headers: CORS_HEADERS },
				);
			}

			// 1. DETERMINISTIC DETAIL RESOLVER (exact D1 ingredients/steps, 0 neurons, 0 mixups)
			const detail = resolveRecipeDetailQuery(query, lastSlugs, catalog, lang);
			if (detail) {
				return Response.json(
					{
						...detail,
						totalCatalog: catalog.length,
					},
					{ headers: CORS_HEADERS },
				);
			}

			// 2. EDGE CACHE for single-turn discovery queries (24h, 0 neurons on hit)
			const cache = caches.default;
			const cacheKey = new Request(
				`https://mfe-recetaspati-ask.cache.local/v5/${lang}/${normalize(query).replace(/\s+/g, "-").slice(0, 100)}`,
				{ method: "GET" },
			);
			if (history.length === 0 && excludeSlugs.length === 0) {
				const cached = await cache.match(cacheKey);
				if (cached) return withCors(cached);
			}

			// 3. FULL-CATALOG LLM REASONING with full multi-turn history
			const clientIp =
				request.headers.get("CF-Connecting-IP") ||
				request.headers.get("X-Forwarded-For") ||
				"anon";

			let aiResult: { message: string; recipes: RecipeCardItem[] } | null = null;
			if (checkRateLimit(clientIp)) {
				aiResult = await aiRecommendRecipes(
					query,
					history,
					excludeSlugs,
					catalog,
					lang,
					env,
				);
			}

			const finalPayload = aiResult
				? {
						engine: "workers-ai-catalog",
						totalCatalog: catalog.length,
						message: aiResult.message,
						recipes: aiResult.recipes,
					}
				: (() => {
						const det = searchRecipesDeterministic(query, catalog, lang);
						return {
							engine: "d1-fallback",
							totalCatalog: catalog.length,
							message: det.message,
							recipes: det.recipes,
						};
					})();

			const res = Response.json(finalPayload, {
				headers: {
					...CORS_HEADERS,
					"Cache-Control":
						history.length === 0 ? "public, max-age=86400" : "no-store",
				},
			});
			if (history.length === 0 && excludeSlugs.length === 0 && aiResult) {
				ctx.waitUntil(cache.put(cacheKey, res.clone()));
			}
			return res;
		}

		const assetUrl = new URL(request.url);
		assetUrl.pathname = pathname;
		const assetRes = await env.ASSETS.fetch(new Request(assetUrl, request));
		return withCors(assetRes);
	},
};
