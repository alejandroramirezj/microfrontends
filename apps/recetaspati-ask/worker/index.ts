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

interface ChatTurn {
	role: "user" | "assistant";
	content: string;
}

const CORS_HEADERS: Record<string, string> = {
	"Access-Control-Allow-Origin": "*",
	"Access-Control-Allow-Methods": "GET, POST, OPTIONS",
	"Access-Control-Allow-Headers": "Content-Type",
};

const SELECT_COLS = `id, slug, title, cover_image, category, servings, prep_minutes, cook_minutes, ingredients, steps`;
const AI_MODEL = "@cf/meta/llama-3.3-70b-instruct-fp8-fast";

// Soft per-IP rate limit (25 req / hour) to stay comfortably within Cloudflare's 10k free neurons/day
const RATE_WINDOW_MS = 60 * 60 * 1000;
const RATE_LIMIT_MAX = 25;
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

// 5-minute in-isolate catalog cache from D1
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

function buildCompactCatalog(catalog: IndexedRecipe[]): string {
	return catalog
		.map((r) => {
			const ingPreview = r.normIngredients.split(" ").slice(0, 10).join(" ");
			return `- slug="${r.slug}" | "${r.title}" | cat: ${r.category}${r.timeLabel ? ` | ${r.timeLabel}` : ""}${ingPreview ? ` | ing: ${ingPreview}` : ""}`;
		})
		.join("\n");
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
	const bySlug = new Map(catalog.map((r) => [r.slug, r]));
	const excludeNote =
		excludeSlugs.length > 0
			? `\nALREADY SHOWN (do NOT repeat unless explicitly asked): ${excludeSlugs.join(", ")}`
			: "";

	const systemPrompt =
		lang === "en"
			? `You are Pati's culinary assistant on recetaspati.com. You see the ENTIRE real catalog of published recipes below.
Use real culinary common sense and follow every user constraint strictly:
- Distinguish meal types naturally: "Tostadas" (toasts) and "Pan de masa madre" (bread) are breakfast/snacks/light bites—do NOT suggest toasts when someone asks what to have for lunch ("comer") unless they ask for toasts. For lunch or dinner, pick actual savory dishes ("Cenas sanas", "Salado", "Ensaladas", "Cremas", or savory mains). For sweet cravings, pick "Postres" or sweet recipes.
- Respect NEGATIONS strictly (e.g., "not toast", "no egg", "nothing sweet"): NEVER include excluded categories, ingredients, or words.
- Maintain multi-turn context from previous messages (e.g. if they first asked for lunch and then say "not toast", keep recommending lunch dishes that are NOT toast).
- Return ONLY valid JSON with exact slugs from the catalog: {"slugs":["slug1","slug2","slug3"],"message":"1 short, warm, specific sentence in English explaining your 3 picks"}
- NEVER invent a recipe or slug not listed below. If fewer than 3 recipes match strictly, return only the ones that genuinely match (1 to 3). If 0 match, say so honestly in "message" and suggest 3 close real alternatives.

REAL CATALOG (${catalog.length} recipes):
${catalogText}${excludeNote}`
			: `Eres el asistente culinario de Pati en recetaspati.com. Tienes delante TODO el recetario real publicado.
Usa sentido común gastronómico real y cumple TODAS las restricciones del usuario al pie de la letra:
- Distingue bien los momentos de comida: las "Tostadas" y "Pan de masa madre" son desayunos/meriendas o cenas muy informales; NO recomiendes tostadas cuando alguien pregunta qué comer al mediodía (salvo que pida tostadas). Para comer o cenar prioriza platos salados de verdad ("Cenas sanas", "Salado", "Ensaladas", "Cremas" o platos salados de "Ideas para Navidad"). Para algo dulce, elige "Postres" o dulces.
- Respeta ESTRICTAMENTE las negaciones ("que no sea tostada", "sin huevo", "nada dulce"): NUNCA incluyas categorías ni ingredientes descartados. Si alguien dice "que no sea tostada", tampoco elijas "mantequilla tostada" ni nada dulce si venía pidiendo comida salada.
- Mantén el hilo de la conversación anterior (si antes preguntó qué comer y ahora dice "que no sea tostada", sigue recomendando platos para comer que NO sean tostadas).
- Devuelve ÚNICAMENTE JSON válido con 3 slugs exactos del catálogo (si hay al menos 3 que encajen): {"slugs":["slug1","slug2","slug3"],"message":"1 frase corta y natural 100% en español (ejemplo: 'Para comer hoy sin tostadas, estas tres opciones te resuelven el plato:')"}
- PROHIBIDO mezclar inglés en el mensaje y PROHIBIDO inventar recetas o slugs que no estén en la lista. Si no encaja ninguna exacta, dilo con naturalidad en "message" y sugiere 3 alternativas reales coherentes.

RECETARIO REAL (${catalog.length} recetas):
${catalogText}${excludeNote}`;

	const messages = [
		{ role: "system" as const, content: systemPrompt },
		...history.slice(-4),
		{ role: "user" as const, content: query },
	];

	try {
		const res = (await env.AI.run(
			AI_MODEL as Parameters<Ai["run"]>[0],
			{
				messages,
				temperature: 0.15,
				max_tokens: 220,
				response_format: {
					type: "json_schema",
					json_schema: {
						name: "recipe_picks",
						schema: {
							type: "object",
							properties: {
								message: { type: "string" },
								slugs: {
									type: "array",
									items: { type: "string" },
								},
							},
							required: ["message", "slugs"],
						},
					},
				},
			} as Parameters<Ai["run"]>[1],
		)) as { response?: string | { message?: string; slugs?: string[] } };

		let parsed: { message?: string; slugs?: unknown[] } | null = null;
		if (res?.response && typeof res.response === "object") {
			parsed = res.response;
		} else if (typeof res?.response === "string") {
			const match = res.response.match(/\{[\s\S]*\}/);
			if (match) parsed = JSON.parse(match[0]);
		}

		if (!parsed) return null;

		const picked: RecipeCardItem[] = [];
		const seen = new Set<string>();
		if (Array.isArray(parsed.slugs)) {
			for (const rawSlug of parsed.slugs) {
				const slug = String(rawSlug).trim();
				const found = bySlug.get(slug);
				if (found && !seen.has(slug)) {
					seen.add(slug);
					picked.push(toPublicCard(found));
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
			let body: {
				query?: string;
				lang?: string;
				history?: ChatTurn[];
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
						.slice(-4)
						.map((t) => ({ role: t.role, content: t.content.slice(0, 260) }))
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

			// 1. EDGE CACHE for single-turn queries (24h, 0 neurons on hit)
			const cache = caches.default;
			const cacheKey = new Request(
				`https://mfe-recetaspati-ask.cache.local/v3/${lang}/${normalize(query).replace(/\s+/g, "-").slice(0, 100)}`,
				{ method: "GET" },
			);
			if (history.length === 0 && excludeSlugs.length === 0) {
				const cached = await cache.match(cacheKey);
				if (cached) return withCors(cached);
			}

			// 2. FULL-CATALOG LLM REASONING (Llama 3.3 70B + JSON Schema over real slugs)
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

			// 3. Emergency fallback to D1 deterministic search if AI unavailable or rate-limited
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
