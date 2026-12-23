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

interface RawToolRow {
	id: string;
	slug: string;
	name: string;
	description: string | null;
	image_url: string | null;
	price: number | null;
	currency: string | null;
}

export interface ToolCardItem {
	id: string;
	slug: string;
	name: string;
	priceLabel: string | null;
	imagePath: string;
	toolUrl: string;
}

export interface VideoCardItem {
	id: string;
	title: string;
	thumbnailUrl: string;
	videoUrl: string;
}

interface ChatTurn {
	role: "user" | "assistant";
	content: string;
}

export interface RecipeVideoItem {
	slug: string;
	title: string;
	videoUrl: string;
	provider: string;
	coverImagePath: string;
	recipeUrl: string;
}

interface RecipeDetailResult {
	engine: "d1-detail" | "d1-clarify";
	message: string;
	recipes: RecipeCardItem[];
	ingredients?: ParsedIngredient[];
	steps?: string[];
	chefTip?: string;
	recipeVideo?: RecipeVideoItem;
	quickReplies?: string[];
}

const CORS_HEADERS: Record<string, string> = {
	"Access-Control-Allow-Origin": "*",
	"Access-Control-Allow-Methods": "GET, POST, OPTIONS",
	"Access-Control-Allow-Headers": "Content-Type",
};

const SELECT_COLS = `id, slug, title, cover_image, category, servings, prep_minutes, cook_minutes, ingredients, steps, chef_tip, video_url, video_provider`;
const AI_MODEL = "@cf/meta/llama-3.3-70b-instruct-fp8-fast";

const RATE_WINDOW_MS = 60 * 60 * 1000;
const RATE_LIMIT_MAX = 120;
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
let cachedTools: { items: Array<ToolCardItem & { normDesc: string }>; expiresAt: number } | null = null;
let cachedVideos: { items: VideoCardItem[]; expiresAt: number } | null = null;

const FALLBACK_VIDEOS: VideoCardItem[] = [
	{ id: "bX6-lXqQP1Q", title: "Qué como en una semana viviendo sola | comidas saludables y realistas", thumbnailUrl: "https://i.ytimg.com/vi/bX6-lXqQP1Q/hqdefault.jpg", videoUrl: "https://www.youtube.com/watch?v=bX6-lXqQP1Q" },
	{ id: "BEo1AxfsymE", title: "Voy a Grecia a buscar melocotones + masterclass de cocina", thumbnailUrl: "https://i.ytimg.com/vi/BEo1AxfsymE/hqdefault.jpg", videoUrl: "https://www.youtube.com/watch?v=BEo1AxfsymE" },
	{ id: "55T9BDI62m8", title: "Hago pan de masa madre de chocolate + despedida de agosto | VLOG", thumbnailUrl: "https://i.ytimg.com/vi/55T9BDI62m8/hqdefault.jpg", videoUrl: "https://www.youtube.com/watch?v=55T9BDI62m8" },
	{ id: "JTj4otlj-7k", title: "Soy chef privada de mis amigos por un fin de semana | pizza casera", thumbnailUrl: "https://i.ytimg.com/vi/JTj4otlj-7k/hqdefault.jpg", videoUrl: "https://www.youtube.com/watch?v=JTj4otlj-7k" },
	{ id: "9ubjT7PLWto", title: "Comer rico y sano | recetas fáciles, equilibradas y con proteína", thumbnailUrl: "https://i.ytimg.com/vi/9ubjT7PLWto/hqdefault.jpg", videoUrl: "https://www.youtube.com/watch?v=9ubjT7PLWto" },
	{ id: "vNxeru9oy_k", title: "CÓMO HACER PAN DE MASA MADRE EN CASA | receta fácil paso a paso", thumbnailUrl: "https://i.ytimg.com/vi/vNxeru9oy_k/hqdefault.jpg", videoUrl: "https://www.youtube.com/watch?v=vNxeru9oy_k" },
];

function formatPriceLabel(price: number | null, currency: string | null): string | null {
	if (price == null || Number.isNaN(price) || price <= 0) return null;
	const cur = (currency || "EUR").toUpperCase();
	const formatted = Number.isInteger(price) ? String(price) : price.toFixed(2).replace(".", ",");
	return cur === "EUR" ? `${formatted} €` : `${formatted} ${cur}`;
}

async function getToolsCatalog(db: D1Database): Promise<Array<ToolCardItem & { normDesc: string }>> {
	const now = Date.now();
	if (cachedTools && now < cachedTools.expiresAt) return cachedTools.items;
	try {
		const result = await db
			.prepare(
				`SELECT id, slug, name, description, image_url, price, currency FROM tools WHERE active = 1 ORDER BY sort_order ASC, created_at DESC`,
			)
			.all<RawToolRow>();
		const items = (result.results ?? []).map((t) => {
			const rawImg = t.image_url?.trim() || "";
			const imagePath = rawImg
				? rawImg.startsWith("http")
					? rawImg
					: `api/media/${rawImg.replace(/^\/+/, "").replace(/^media\//, "")}`
				: "";
			return {
				id: t.id,
				slug: t.slug,
				name: t.name,
				priceLabel: formatPriceLabel(t.price, t.currency),
				imagePath,
				toolUrl: `https://recetaspati.com/utensilios/${t.slug}`,
				normDesc: (t.description ?? "").replace(/\s+/g, " ").trim().slice(0, 90),
			};
		});
		cachedTools = { items, expiresAt: now + 5 * 60 * 1000 };
		return items;
	} catch {
		return [];
	}
}

async function getYoutubeVideosCatalog(): Promise<VideoCardItem[]> {
	const now = Date.now();
	if (cachedVideos && now < cachedVideos.expiresAt) return cachedVideos.items;
	try {
		const res = await fetch("https://www.youtube.com/@recetaspatii/videos?hl=es", {
			headers: {
				"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124 Safari/537.36",
				"Accept-Language": "es",
			},
		});
		if (!res.ok) return FALLBACK_VIDEOS;
		const html = await res.text();
		const start = html.indexOf("var ytInitialData = ") + "var ytInitialData = ".length;
		const end = html.indexOf(";</script>", start);
		if (start < 20 || end < 0) return FALLBACK_VIDEOS;
		const data = JSON.parse(html.slice(start, end)) as unknown;
		const out: VideoCardItem[] = [];
		const seen = new Set<string>();
		const walk = (node: unknown): void => {
			if (Array.isArray(node)) {
				node.forEach(walk);
				return;
			}
			if (typeof node !== "object" || node === null) return;
			const obj = node as Record<string, unknown>;
			if (typeof obj.lockupViewModel === "object" && obj.lockupViewModel !== null) {
				const lockup = obj.lockupViewModel as Record<string, unknown>;
				const id = typeof lockup.contentId === "string" ? lockup.contentId : "";
				const metadata = lockup.metadata as Record<string, unknown> | undefined;
				const lockupMeta = metadata?.lockupMetadataViewModel as Record<string, unknown> | undefined;
				const title = (lockupMeta?.title as Record<string, unknown> | undefined)?.content;
				if (id && typeof title === "string" && !seen.has(id)) {
					seen.add(id);
					out.push({
						id,
						title: title.replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, "&"),
						thumbnailUrl: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
						videoUrl: `https://www.youtube.com/watch?v=${id}`,
					});
				}
			}
			for (const value of Object.values(obj)) walk(value);
		};
		walk(data);
		const finalList = out.length > 0 ? out.slice(0, 15) : FALLBACK_VIDEOS;
		cachedVideos = { items: finalList, expiresAt: now + 30 * 60 * 1000 };
		return finalList;
	} catch {
		return FALLBACK_VIDEOS;
	}
}

function wantsToolsContext(text: string): boolean {
	const n = normalize(text);
	// Solo activar cuando preguntan explícitamente por utensilios/básicos o qué producto/marca usa Pati.
	// NUNCA activar cuando piden recetas "en air fryer", "en sartén", "al horno", etc.
	if (/\b(basicos de cocina|mis basicos|tus basicos|utensilios|electrodomesticos|donde comprar|herramientas de cocina)\b/.test(n)) {
		return true;
	}
	if (/\b(que|cual|cuales)\s+(air\s*fryer|airfryer|freidora|batidora|sarten|olla|molde|cuchillo|bascula|cafetera|robot|marca|utensilio|electrodomestico)\s+(usas|utilizas|recomiendas|tienes|me recomiendas)\b/.test(n)) {
		return true;
	}
	return false;
}

function wantsVideosContext(text: string): boolean {
	const n = normalize(text);
	return /\b(video|videos|youtube|vlog|vlogs|canal|ver en video|tutorial|episodio)\b/.test(n);
}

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
	"que", "cuales", "cual", "son", "los", "las", "el", "la", "de", "del", "para",
	"con", "sin", "por", "favor", "porfa", "una", "uno", "unos", "unas",
	"ingredientes", "ingrediente", "cantidad", "cantidades", "medidas",
	"lleva", "llevan", "necesito", "tiene", "tienen", "comprar", "tengo",
	"puedes", "decir", "decirme", "pasame", "cuentame", "quiero", "saber",
	"lista", "compra", "pasos", "paso", "como", "hace", "hacen", "hago",
	"preparar", "preparo", "preparacion", "elaboracion", "receta", "recetas",
	"plato", "dame", "dime", "ver", "muestrame", "explicame", "resumeme",
	"consejo", "consejos", "truco", "trucos", "tip", "tips", "secreto", "secretos",
	"video", "videos", "reel", "tiktok", "clip", "enlace", "link", "pasamelo", "ponme", "ponmelo",
	"pati", "tuyo", "tuya", "das", "recomiendas",
	"what", "are", "the", "ingredients", "steps", "how", "make", "for", "of", "with", "recipe",
	"esta", "esa", "ese", "esto", "aquella", "ultima", "anterior",
]);

function findBestTitleMatch(
	normQuery: string,
	candidates: IndexedRecipe[],
	isRecentContext = false,
): { recipe: IndexedRecipe; score: number } | null {
	const qTokens = normQuery
		.split(/\s+/)
		.filter((w) => w.length >= 3 && !DETAIL_STOPWORDS.has(w));
	if (qTokens.length === 0) return null;

	const joined = qTokens.join(" ");
	let best: { recipe: IndexedRecipe; score: number; hits: number } | null = null;
	let secondHits = 0;

	for (const r of candidates) {
		if (
			normQuery.includes(r.normTitle) ||
			(qTokens.length >= 2 && r.normTitle.includes(joined))
		) {
			const s = 20 + qTokens.length * 4;
			if (!best || s > best.score) {
				if (best) secondHits = Math.max(secondHits, best.hits);
				best = { recipe: r, score: s, hits: qTokens.length };
			}
			continue;
		}
		const titleWords = r.normTitle
			.split(/\s+/)
			.filter((w) => w.length >= 3 && !DETAIL_STOPWORDS.has(w));
		let hits = 0;
		for (const q of qTokens) {
			if (
				titleWords.some(
					(tw) =>
						tw === q ||
						(q.length >= 4 && (tw.startsWith(q) || q.startsWith(tw))),
				)
			) {
				hits++;
			}
		}
		if (hits === 0) continue;
		const coverage = hits / Math.max(1, qTokens.length);
		const score = hits * 3 + coverage * 4;
		if (!best || score > best.score) {
			if (best) secondHits = Math.max(secondHits, best.hits);
			best = { recipe: r, score, hits };
		} else {
			secondHits = Math.max(secondHits, hits);
		}
	}

	if (!best) return null;
	// In recent context (the 2-3 cards just shown), any unique word match wins even with typos like "lso bocaditos"
	if (isRecentContext && best.hits >= 1 && best.hits > secondHits) {
		return { recipe: best.recipe, score: best.score };
	}
	if (best.score < 6) return null;
	return { recipe: best.recipe, score: best.score };
}

/**
 * 100% deterministic resolver for ingredients / steps / Pati's tip backed directly by D1.
 * Eliminates hallucinations (like inventing ingredients), respects lastSlugs first, and speaks in Pati's warm voice.
 */
function resolveRecipeDetailQuery(
	query: string,
	lastSlugs: string[],
	catalog: IndexedRecipe[],
	lang: "es" | "en",
): RecipeDetailResult | null {
	const norm = normalize(query);
	const isEn = lang === "en";

	const wantsChannelVideos =
		/\b(youtube|vlog|vlogs|canal|tus videos|videos de youtube)\b/.test(norm);
	const wantsVideo =
		!wantsChannelVideos &&
		/\b(video|reel|tiktok|ver el video|me das el video|pasame el video|ponme el video|donde veo el video|tiene video)\b/.test(
			norm,
		);
	const wantsTip =
		/\b(consejo|consejos|truco|trucos|tip|tips|secreto|secretos)\b/.test(norm);
	const wantsIngredients =
		/\b(ingrediente|ingredientes|que lleva|que llevan|lleva|llevan|necesito para|que tengo que comprar|lista de la compra|ingredients|what do i need)\b/.test(
			norm,
		);
	const wantsSteps =
		/\b(pasos|paso a paso|como se hace|como se hacen|como hago|como preparar|como la hago|como lo hago|preparacion|elaboracion|resumeme|steps|how to make|instructions)\b/.test(
			norm,
		);

	if (!wantsIngredients && !wantsSteps && !wantsTip && !wantsVideo) return null;

	const bySlug = new Map(catalog.map((r) => [r.slug, r]));
	const lastRecipes = lastSlugs
		.map((s) => bySlug.get(s))
		.filter((r): r is IndexedRecipe => Boolean(r));

	let target: IndexedRecipe | null = null;

	// 1. Explicit ordinal reference to last shown cards ("la primera", "la segunda"...)
	if (lastRecipes.length > 0) {
		if (/\b(primera|primero|1a|1o|la 1|el 1|first|1st)\b/.test(norm)) {
			target = lastRecipes[0] ?? null;
		} else if (/\b(segunda|segundo|2a|2o|la 2|el 2|second|2nd)\b/.test(norm)) {
			target = lastRecipes[1] ?? null;
		} else if (/\b(tercera|tercero|3a|3o|la 3|el 3|third|3rd)\b/.test(norm)) {
			target = lastRecipes[2] ?? null;
		}
	}

	// 2. Match by recipe title — ALWAYS check recently shown recipes FIRST (typo-tolerant!), then full catalog
	if (!target && lastRecipes.length > 0) {
		const recentMatch = findBestTitleMatch(norm, lastRecipes, true);
		if (recentMatch) target = recentMatch.recipe;
	}
	if (!target) {
		const globalMatch = findBestTitleMatch(norm, catalog);
		if (globalMatch) target = globalMatch.recipe;
	}

	// 3. Single recipe in context -> unambiguous
	if (!target && lastRecipes.length === 1) {
		target = lastRecipes[0];
	}

	// 4. Multiple recipes in context and user asked generically -> clarify warmly in Pati's voice
	if (!target && lastRecipes.length > 1) {
		const prefix = wantsVideo
			? isEn
				? "Video for "
				: "Vídeo de "
			: wantsTip
				? isEn
					? "Tip for "
					: "Consejo de "
				: wantsSteps
					? isEn
						? "Steps for "
						: "Pasos de "
					: isEn
						? "Ingredients for "
						: "Ingredientes de ";
		return {
			engine: "d1-clarify",
			message: wantsVideo
				? isEn
					? "Which of these recipes do you want the video for?"
					: "¿De cuál de estas quieres ver el vídeo?"
				: wantsTip
					? isEn
						? "Which of these recipes do you want my tip for?"
						: "¿De cuál de estas quieres que te cuente mi truco?"
					: wantsSteps
						? isEn
							? "Which of these recipes do you want the steps for?"
							: "¿De cuál de estas quieres ver el paso a paso?"
						: isEn
							? "Which of these recipes do you want the ingredients for?"
							: "¿De cuál de estas quieres la lista de ingredientes?",
			recipes: [],
			quickReplies: lastRecipes.map((r) => `${prefix}${r.title}`),
		};
	}

	// 5. No recipes in context and no recipe title matched -> ask warmly
	if (!target) {
		const isPureDetailAsk =
			norm
				.split(/\s+/)
				.filter((w) => w.length >= 3 && !DETAIL_STOPWORDS.has(w)).length === 0;
		if (isPureDetailAsk) {
			return {
				engine: "d1-clarify",
				message: wantsVideo
					? isEn
						? "Which recipe would you like the video for? Tell me its name."
						: "¿De qué receta quieres ver el vídeo? Dime cuál es y te lo pongo."
					: wantsTip
						? isEn
							? "Which recipe would you like my tip for? Tell me its name."
							: "¿De qué receta quieres que te cuente mi truco? Dime cuál es."
						: wantsSteps
							? isEn
								? "Which recipe would you like the steps for? Tell me its name."
								: "¿De qué receta quieres el paso a paso? Dime cuál es."
							: isEn
								? "Which recipe would you like the ingredients for? Tell me its name."
								: "¿De qué receta necesitas los ingredientes? Dime el nombre y te los paso.",
				recipes: [],
			};
		}
		return null;
	}

	// Return EXACT data from D1 in Pati's warm voice (0% hallucination, 0 neurons)
	if (wantsVideo && !wantsIngredients && !wantsSteps && !wantsTip) {
		if (target.videoUrl) {
			const provider =
				target.videoProvider ||
				(target.videoUrl.includes("tiktok")
					? "tiktok"
					: target.videoUrl.includes("instagram")
						? "instagram"
						: target.videoUrl.includes("youtu")
							? "youtube"
							: "video");
			return {
				engine: "d1-detail",
				message: isEn
					? `Here's the video for **${target.title}**:`
					: `¡Claro! Aquí tienes el vídeo de **${target.title}**:`,
				recipes: [toPublicCard(target)],
				recipeVideo: {
					slug: target.slug,
					title: target.title,
					videoUrl: target.videoUrl,
					provider,
					coverImagePath: target.imagePath,
					recipeUrl: target.recipeUrl,
				},
			};
		}
		return {
			engine: "d1-detail",
			message: isEn
				? `I don't have a video linked for **${target.title}** yet, but here's the step-by-step:`
				: `De **${target.title}** todavía no tengo el vídeo enlazado aquí, pero te dejo los pasos súper claros:`,
			recipes: [toPublicCard(target)],
			steps: target.steps,
		};
	}
	if (wantsTip && !wantsIngredients && !wantsSteps) {
		if (target.chefTip) {
			return {
				engine: "d1-detail",
				message: isEn
					? `Here's my tip for **${target.title}**: ${target.chefTip}`
					: `Mi truco para **${target.title}**: ${target.chefTip}`,
				recipes: [toPublicCard(target)],
				chefTip: target.chefTip,
			};
		}
		return {
			engine: "d1-detail",
			message: isEn
				? `I don't have an extra tip written for **${target.title}**, because it's super easy on its own — here are the steps:`
				: `Para **${target.title}** no hace falta ningún truco raro porque sale súper fácil sola; te dejo los pasos por si quieres echarles un ojo:`,
			recipes: [toPublicCard(target)],
			steps: target.steps,
		};
	}

	if (wantsSteps && !wantsIngredients) {
		return {
			engine: "d1-detail",
			message: isEn
				? `Super easy! Here's how I make **${target.title}** step by step:`
				: `¡Súper fácil! Así preparo yo **${target.title}** paso a paso:`,
			recipes: [toPublicCard(target)],
			steps: target.steps,
			...(target.chefTip ? { chefTip: target.chefTip } : {}),
		};
	}

	return {
		engine: "d1-detail",
		message: isEn
			? `Here's everything you need for **${target.title}**:`
			: `¡Claro! Para **${target.title}** solo necesitas esto:`,
		recipes: [toPublicCard(target)],
		ingredients: target.ingredients,
		...(wantsSteps ? { steps: target.steps } : {}),
		...(target.chefTip ? { chefTip: target.chefTip } : {}),
	};
}

// Compact catalog with [dulce]/[salado] tag + numeric indices (keeps Workers AI Prompt Caching hot!)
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
			return `${idx}|${r.title}|${r.flavor}|${r.category}${r.timeLabel ? `|${r.timeLabel}` : ""}${ing ? `|${ing}` : ""}`;
		})
		.join("\n");
	cachedCompactCatalog = { ref: catalog, text };
	return text;
}

function isCompleteMessage(msg: string): boolean {
	const t = msg.trim();
	if (t.length < 8) return false;
	// Detect unclosed bold markers or abrupt cut-off
	const boldCount = (t.match(/\*\*/g) || []).length;
	if (boldCount % 2 !== 0) return false;
	if (/\b(una|un|el|la|los|las|de|con|para|y|o)\s*$/i.test(t)) return false;
	return true;
}

async function aiRecommendRecipes(
	query: string,
	history: ChatTurn[],
	excludeSlugs: string[],
	catalog: IndexedRecipe[],
	tools: Array<ToolCardItem & { normDesc: string }>,
	videos: VideoCardItem[],
	lang: "es" | "en",
	env: Env,
): Promise<{
	message: string;
	recipes: RecipeCardItem[];
	tools: ToolCardItem[];
	videos: VideoCardItem[];
} | null> {
	const catalogText = buildCompactCatalog(catalog);
	const slugToIdx = new Map(catalog.map((r, i) => [r.slug, i]));
	const excludeIds = excludeSlugs
		.map((s) => slugToIdx.get(s))
		.filter((id): id is number => id !== undefined);

	// Keep systemPrompt STATIC when no tools/videos are injected so Workers AI Prefix Caching hits 100%!
	const toolsSection =
		tools.length > 0
			? `\n\nMIS BÁSICOS DE COCINA (devuelve "toolIds" SOLO porque preguntan qué utensilios uso):\n${tools
					.map((t, i) => `${i}|${t.name}${t.priceLabel ? `|${t.priceLabel}` : ""}${t.normDesc ? `|${t.normDesc}` : ""}`)
					.join("\n")}`
			: "";
	const videosSection =
		videos.length > 0
			? `\n\nMIS VÍDEOS DE YOUTUBE (devuelve "videoIds" SOLO porque preguntan por vídeos/YouTube):\n${videos
					.map((v, i) => `${i}|${v.title}`)
					.join("\n")}`
			: "";

	const systemPrompt =
		lang === "en"
			? `You are Pati (@recetaspati), a warm home cook from Granada speaking in first person on recetaspati.com. Pick 1 to 3 real recipes from the numbered catalog below (format: ID|Title|dulce/salado|Category|Time|Key ingredients).
Strict rules:
- Afternoon snack ("merendar") or dessert ("postre") or sweet craving: ONLY pick recipes marked "dulce" (cookies, cakes, brownies, cinnamon rolls, sweet Christmas treats, peanut butter banana toast). NEVER savory dishes, creams, salads, or sourdough starter guides.
- Breakfast ("desayunar"): pick "dulce", "Desayunos" or "Tostadas" (NEVER "Masa madre desde cero" unless asked how to make sourdough starter).
- Lunch / dinner: ONLY pick "salado" ("Cenas sanas", "Salado", "Ensaladas", "Cremas" or savory "Ideas para Navidad").
- Zero padding: if only 1 or 2 recipes genuinely match (e.g. sweet potato, air fryer), return ONLY those 1 or 2. Never pad with unrelated dishes.
- Respect every negation strictly ("no avocado", "no toast", "no egg").
- Mention ONLY the exact recipes you return in "ids", using **bold** for their names.
- Speak like real Pati: warm, enthusiastic, natural (1-2 crisp sentences, never dry one-liners). NEVER use robotic filler like "Great choice!", "delicious options" or "Would you like the recipe?".
- Return ONLY JSON: {"ids":[...],"toolIds":[...],"videoIds":[...],"message":"..."}.

CATALOG:
${catalogText}${toolsSection}${videosSection}`
			: `Eres Pati (@recetaspati), cocinera casera de Granada, hablando de tú a tú en primera persona en recetaspati.com. Elige de 1 a 3 recetas reales del catálogo numerado (formato: ID|Título|dulce/salado|Categoría|Tiempo|Ingredientes).
Reglas estrictas:
- Merendar, postre o algo dulce: SOLO recetas marcadas como "dulce" (galletas, cookies, bizcochos, tartas, cinnamon rolls, trufas, tostada dulce de plátano y cacahuete...). JAMÁS platos "salado", cremas, ensaladas, palmeritas saladas ni guías de masa madre (salvo que pidan expresamente algo salado).
- Desayunar: "dulce", "Desayunos" o "Tostadas" (NUNCA la guía "Masa madre desde cero" salvo que pregunten cómo hacer masa madre).
- Comer o cenar: SOLO recetas marcadas como "salado" ("Cenas sanas", "Salado", "Ensaladas", "Cremas" o salados de "Ideas para Navidad").
- CERO relleno: si solo encajan 1 o 2 recetas de verdad (por ejemplo, con boniato o en air fryer), devuelve SOLO esas 1 o 2. Nunca rellenes hasta 3 con una receta que no cumpla.
- Cumple ESTRICTAMENTE cualquier negación ("sin aguacate", "sin huevo", "que no sea tostada").
- Consistencia 1:1: en "message" nombra SIEMPRE con **negritas** los platos exactos que devuelves en "ids" (y ninguno más).
- Tono 100% Pati real: cálida, cercana, espontánea, en 1 o 2 frases con chispa (ej: "Para merendar hoy yo me tiraría de cabeza a las **Galletas saludables en air fryer** o los **Cinnamon rolls**, quedan brutales y vuelan en casa"). Nunca pongas frases secas tipo "Te recomiendo algo para merendar" ni "Utilizo la...".
- PROHIBIDO sonar a chatbot: NUNCA digas "¡Genial elección!", "deliciosas opciones", "combinación deliciosa", "¿Te gustaría que te dé la receta?" ni "¿Quieres saber más?".
- Devuelve SOLO JSON: {"ids":[...],"toolIds":[...],"videoIds":[...],"message":"..."}. Si no hay sección de básicos o vídeos abajo, deja "toolIds":[] y "videoIds":[].

CATÁLOGO:
${catalogText}${toolsSection}${videosSection}`;

	const userContent =
		excludeIds.length > 0
			? `${query}\n[Evita repetir estos IDs ya mostrados salvo que pida uno de ellos: ${excludeIds.join(",")}]`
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
				temperature: 0.25,
				max_tokens: 260,
				response_format: {
					type: "json_schema",
					json_schema: {
						name: "pati_picks",
						schema: {
							type: "object",
							properties: {
								ids: { type: "array", items: { type: "integer" } },
								toolIds: { type: "array", items: { type: "integer" } },
								videoIds: { type: "array", items: { type: "integer" } },
								message: { type: "string" },
							},
							required: ["ids", "toolIds", "videoIds", "message"],
						},
					},
				},
			},
			{
				extraHeaders: {
					"x-session-affinity": `recetaspati-ask-${lang}-v14`,
				},
			},
		)) as {
			response?:
				| string
				| { message?: string; ids?: number[]; toolIds?: number[]; videoIds?: number[] };
		};

		let parsed: {
			message?: string;
			ids?: unknown[];
			toolIds?: unknown[];
			videoIds?: unknown[];
		} | null = null;
		if (res?.response && typeof res.response === "object") {
			parsed = res.response;
		} else if (typeof res?.response === "string") {
			const match = res.response.match(/\{[\s\S]*\}/);
			if (match) parsed = JSON.parse(match[0]);
		}

		if (!parsed) return null;

		const normQ = normalize(query);
		const strictlySweet =
			/\b(postre|postres|merendar|merienda|dulce|dulces|dessert|sweet)\b/.test(normQ) &&
			!/\b(salado|salados|tostada|tostadas|savoury|savory)\b/.test(normQ);

		const pickedRecipes: RecipeCardItem[] = [];
		const seenRecipes = new Set<number>();
		if (Array.isArray(parsed.ids)) {
			for (const rawId of parsed.ids) {
				const idx = Number(rawId);
				if (
					Number.isInteger(idx) &&
					idx >= 0 &&
					idx < catalog.length &&
					!seenRecipes.has(idx)
				) {
					if (strictlySweet && catalog[idx].flavor !== "dulce") continue;
					seenRecipes.add(idx);
					pickedRecipes.push(toPublicCard(catalog[idx]));
				}
				if (pickedRecipes.length >= 3) break;
			}
		}

		const pickedTools: ToolCardItem[] = [];
		const seenTools = new Set<number>();
		if (tools.length > 0 && Array.isArray(parsed.toolIds)) {
			for (const rawId of parsed.toolIds) {
				const idx = Number(rawId);
				if (Number.isInteger(idx) && idx >= 0 && idx < tools.length && !seenTools.has(idx)) {
					seenTools.add(idx);
					const { normDesc: _ignored, ...pub } = tools[idx];
					pickedTools.push(pub);
				}
				if (pickedTools.length >= 3) break;
			}
		}

		const pickedVideos: VideoCardItem[] = [];
		const seenVideos = new Set<number>();
		if (videos.length > 0 && Array.isArray(parsed.videoIds)) {
			for (const rawId of parsed.videoIds) {
				const idx = Number(rawId);
				if (Number.isInteger(idx) && idx >= 0 && idx < videos.length && !seenVideos.has(idx)) {
					seenVideos.add(idx);
					pickedVideos.push(videos[idx]);
				}
				if (pickedVideos.length >= 3) break;
			}
		}

		const cleanMessage =
			typeof parsed.message === "string"
				? parsed.message
						.replace(/^\s*>\s*/gm, "")
						.replace(/\s*\((?:#|T|V)?\d+\)/gi, "")
						.replace(/\s{2,}/g, " ")
						.trim()
				: "";

		if (
			pickedRecipes.length === 0 &&
			pickedTools.length === 0 &&
			pickedVideos.length === 0 &&
			!cleanMessage
		) {
			return null;
		}

		return {
			recipes: pickedRecipes,
			tools: pickedTools,
			videos: pickedVideos,
			message:
				cleanMessage && isCompleteMessage(cleanMessage)
					? cleanMessage
					: lang === "en"
						? "Here are my picks for you:"
						: "Te dejo estas ideas que nunca fallan:",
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
				sessionId?: string;
				turnIndex?: number;
				host?: string;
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

			const sessionId =
				typeof body.sessionId === "string" && body.sessionId.trim()
					? body.sessionId.trim().slice(0, 64)
					: crypto.randomUUID();
			const turnIndex =
				typeof body.turnIndex === "number" && Number.isFinite(body.turnIndex) && body.turnIndex >= 1
					? Math.floor(body.turnIndex)
					: Math.floor(history.length / 2) + 1;
			const originHost =
				typeof body.host === "string" && body.host.trim()
					? body.host.trim().slice(0, 120)
					: request.headers.get("Origin") || request.headers.get("Referer") || "";

			const logTurn = (payload: {
				engine: string;
				message: string;
				recipes: RecipeCardItem[];
				tools?: ToolCardItem[];
				videos?: VideoCardItem[];
			}) => {
				ctx.waitUntil(
					env.RECETAS_DB.prepare(
						`INSERT INTO ask_conversations (id, session_id, turn_index, query, answer, engine, recipes_json, tools_json, videos_json, lang, host, created_at)
						 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
					)
						.bind(
							crypto.randomUUID(),
							sessionId,
							turnIndex,
							query,
							payload.message,
							payload.engine,
							JSON.stringify(payload.recipes.map((r) => ({ slug: r.slug, title: r.title, category: r.category }))),
							JSON.stringify((payload.tools ?? []).map((t) => ({ slug: t.slug, name: t.name }))),
							JSON.stringify((payload.videos ?? []).map((v) => ({ id: v.id, title: v.title }))),
							lang,
							originHost,
							new Date().toISOString(),
						)
						.run()
						.catch(() => {
							/* ignore logging failures */
						}),
				);
			};

			// 1. DETERMINISTIC DETAIL RESOLVER (exact D1 ingredients / steps / tip, 0 hallucination)
			const detail = resolveRecipeDetailQuery(query, lastSlugs, catalog, lang);
			if (detail) {
				logTurn({
					engine: detail.engine,
					message: detail.message,
					recipes: detail.recipes,
				});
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
				`https://mfe-recetaspati-ask.cache.local/v14/${lang}/${normalize(query).replace(/\s+/g, "-").slice(0, 100)}`,
				{ method: "GET" },
			);
			const canUseCache = history.length === 0 && excludeSlugs.length === 0 && lastSlugs.length === 0;
			if (canUseCache) {
				const cached = await cache.match(cacheKey);
				if (cached) {
					try {
						const cachedJson = (await cached.clone().json()) as {
							engine?: string;
							message?: string;
							recipes?: RecipeCardItem[];
							tools?: ToolCardItem[];
							videos?: VideoCardItem[];
						};
						logTurn({
							engine: `${cachedJson.engine ?? "cache"}:hit`,
							message: cachedJson.message ?? "",
							recipes: cachedJson.recipes ?? [],
							tools: cachedJson.tools ?? [],
							videos: cachedJson.videos ?? [],
						});
					} catch {
						/* ignore */
					}
					return withCors(cached);
				}
			}

			// Cargar básicos o vídeos SOLO cuando preguntan explícitamente por ellos
			const combinedContext = `${history.map((h) => h.content).join(" ")} ${query}`;
			const [toolsCatalog, videosCatalog] = await Promise.all([
				wantsToolsContext(combinedContext) ? getToolsCatalog(env.RECETAS_DB) : Promise.resolve([]),
				wantsVideosContext(combinedContext) ? getYoutubeVideosCatalog() : Promise.resolve([]),
			]);

			// 3. FULL-CATALOG LLM REASONING with Prompt Caching
			const clientIp =
				request.headers.get("CF-Connecting-IP") ||
				request.headers.get("X-Forwarded-For") ||
				"anon";

			let aiResult: {
				message: string;
				recipes: RecipeCardItem[];
				tools: ToolCardItem[];
				videos: VideoCardItem[];
			} | null = null;
			if (checkRateLimit(clientIp)) {
				aiResult = await aiRecommendRecipes(
					query,
					history,
					excludeSlugs,
					catalog,
					toolsCatalog,
					videosCatalog,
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
						tools: aiResult.tools,
						videos: aiResult.videos,
					}
				: (() => {
						const det = searchRecipesDeterministic(query, catalog, lang);
						return {
							engine: "d1-fallback",
							totalCatalog: catalog.length,
							message: det.message,
							recipes: det.recipes,
							tools: [],
							videos: [],
						};
					})();

			logTurn(finalPayload);

			const res = Response.json(finalPayload, {
				headers: {
					...CORS_HEADERS,
					"Cache-Control":
						canUseCache ? "public, max-age=86400" : "no-store",
				},
			});
			if (canUseCache && aiResult && isCompleteMessage(aiResult.message)) {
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
