export interface RawRecipeRow {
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
	chef_tip?: string | null;
	video_url?: string | null;
	video_provider?: string | null;
}

export interface RecipeCardItem {
	id: string;
	slug: string;
	title: string;
	category: string;
	totalMinutes: number;
	timeLabel: string | null;
	servings: number | null;
	imagePath: string;
	recipeUrl: string;
}

export interface ParsedIngredient {
	name: string;
	quantity?: string;
}

export interface IndexedRecipe extends RecipeCardItem {
	ingredients: ParsedIngredient[];
	steps: string[];
	chefTip: string | null;
	videoUrl: string | null;
	videoProvider: string | null;
	flavor: "dulce" | "salado";
	normTitle: string;
	normCategory: string;
	normIngredients: string;
	normSteps: string;
}

const STOPWORDS = new Set([
	"oye",
	"hola",
	"quiero",
	"dame",
	"busco",
	"algo",
	"para",
	"hoy",
	"esta",
	"noche",
	"una",
	"unas",
	"unos",
	"con",
	"que",
	"tengo",
	"casa",
	"hacer",
	"preparar",
	"cocinar",
	"receta",
	"recetas",
	"pati",
	"por",
	"favor",
	"puedo",
	"como",
	"mas",
	"muy",
	"poco",
	"del",
	"las",
	"los",
	"ingrediente",
	"ingredientes",
	"cantidad",
	"cantidades",
	"paso",
	"pasos",
	"lleva",
	"llevan",
	"necesito",
	"tiene",
	"tienen",
	"dime",
	"pasame",
	"ver",
	"muestrame",
	"ingredients",
	"steps",
	"the",
	"for",
	"with",
	"some",
	"recipe",
	"recipes",
	"what",
	"can",
	"make",
	"today",
	"tonight",
	"want",
	"something",
	"give",
]);

const EN_TO_ES: Record<string, string> = {
	"sweet potato": "boniato",
	chicken: "pollo",
	salmon: "salmon",
	oats: "avena",
	oatmeal: "avena",
	avocado: "aguacate",
	egg: "huevo",
	eggs: "huevo",
	cheese: "queso",
	zucchini: "calabacin",
	potato: "patata",
	tuna: "atun",
	banana: "platano",
	strawberry: "fresa",
	chocolate: "chocolate",
	cookies: "galletas",
	cake: "tarta",
	dessert: "postre",
	desserts: "postres",
	breakfast: "desayuno",
	dinner: "cena",
	lunch: "comida",
	quick: "rapido",
	fast: "rapido",
	healthy: "saludable",
	light: "ligero",
};

export function normalize(input: string): string {
	return input
		.toLowerCase()
		.normalize("NFD")
		.replace(/[\u0300-\u036f]/g, "")
		.replace(/[^a-z0-9\s-]/g, " ")
		.replace(/\s+/g, " ")
		.trim();
}

function formatTotalTime(prep: number | null, cook: number | null): {
	totalMinutes: number;
	timeLabel: string | null;
} {
	const total = (prep ?? 0) + (cook ?? 0);
	if (total <= 0) return { totalMinutes: 0, timeLabel: null };
	if (total >= 60) {
		const hours = Math.floor(total / 60);
		const mins = total % 60;
		return {
			totalMinutes: total,
			timeLabel: mins > 0 ? `${hours} h ${mins} min` : `${hours} h`,
		};
	}
	return { totalMinutes: total, timeLabel: `${total} min` };
}

function toR2Key(coverImage: string): string {
	return coverImage.replace(/^\/+/, "").replace(/^media\//, "");
}

function parseStructuredIngredients(raw: string | null): ParsedIngredient[] {
	if (!raw) return [];
	try {
		const parsed = JSON.parse(raw) as unknown;
		if (!Array.isArray(parsed)) return [];
		return parsed
			.map((item) => {
				if (typeof item === "string") {
					const name = item.trim();
					return name ? { name } : null;
				}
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

function parseStructuredSteps(raw: string | null): string[] {
	if (!raw) return [];
	try {
		const parsed = JSON.parse(raw) as unknown;
		if (!Array.isArray(parsed)) return [];
		return parsed
			.map((item) => {
				if (typeof item === "string") return item.trim();
				if (item && typeof item === "object") {
					const obj = item as { title?: unknown; body?: unknown; text?: unknown };
					const body =
						typeof obj.body === "string"
							? obj.body.trim()
							: typeof obj.text === "string"
								? obj.text.trim()
								: "";
					const title = typeof obj.title === "string" ? obj.title.trim() : "";
					if (title && body) return `${title}: ${body}`;
					return body || title;
				}
				return "";
			})
			.filter(Boolean);
	} catch {
		return [];
	}
}

function classifyFlavor(
	normCategory: string,
	normTitle: string,
	normIngredients: string,
): "dulce" | "salado" {
	if (normCategory.includes("postre")) return "dulce";
	if (
		normCategory.includes("cena") ||
		normCategory.includes("ensalada") ||
		normCategory.includes("crema") ||
		normCategory.includes("salado")
	) {
		return "salado";
	}
	if (/\b(salado|salados|salada|saladas)\b/.test(normTitle)) return "salado";
	const text = `${normTitle} ${normIngredients}`;
	const savoryRe =
		/\b(jamon|pollo|ternera|pavo|salmon|atun|melva|aguacate|tomate|feta|parmesano|burrata|salchichon|sobrasada|longaniza|mozzarella|berenjena|calabacin|patata|boniato|cebolla|pepinillo|rucula|espinaca|huevo mollet|tortilla)\b/;
	const sweetRe =
		/\b(chocolate|oreo|galleta|galletas|tarta|cheesecake|cookie|cookies|brownie|bizcocho|donut|donuts|muffin|muffins|tortita|tortitas|cinnamon|helado|flan|tiramisu|lotus|azucar|platano|cacahuete|cacao|trufa|trufas|muneco|munecos|osito|ositos|tableta|kinder|dinosaurio|cereales|lacasitos|canela)\b/;
	if (sweetRe.test(normTitle) && !savoryRe.test(normTitle)) return "dulce";
	if (sweetRe.test(text) && !savoryRe.test(text)) return "dulce";
	return "salado";
}

export function indexRecipeRow(row: RawRecipeRow): IndexedRecipe {
	const { totalMinutes, timeLabel } = formatTotalTime(
		row.prep_minutes,
		row.cook_minutes,
	);
	const r2Key = row.cover_image ? toR2Key(row.cover_image) : "";
	const isExternal = row.cover_image?.startsWith("http");
	const category = row.category?.trim() || "Receta";
	const ingredients = parseStructuredIngredients(row.ingredients);
	const steps = parseStructuredSteps(row.steps);
	const normTitle = normalize(row.title);
	const normCategory = normalize(category);
	const normIngredients = normalize(ingredients.map((i) => i.name).join(" "));

	return {
		id: row.id,
		slug: row.slug,
		title: row.title,
		category,
		totalMinutes,
		timeLabel,
		servings: row.servings,
		imagePath: isExternal ? (row.cover_image as string) : `api/media/${r2Key}`,
		recipeUrl: `https://recetaspati.com/receta/${row.slug}`,
		ingredients,
		steps,
		chefTip: row.chef_tip?.trim() || null,
		videoUrl: row.video_url?.trim() || null,
		videoProvider: row.video_provider?.trim().toLowerCase() || null,
		flavor: classifyFlavor(normCategory, normTitle, normIngredients),
		normTitle,
		normCategory,
		normIngredients,
		normSteps: normalize(steps.join(" ")),
	};
}

export function toPublicCard(r: IndexedRecipe): RecipeCardItem {
	return {
		id: r.id,
		slug: r.slug,
		title: r.title,
		category: r.category,
		totalMinutes: r.totalMinutes,
		timeLabel: r.timeLabel,
		servings: r.servings,
		imagePath: r.imagePath,
		recipeUrl: r.recipeUrl,
	};
}

function translateQueryToEs(normQuery: string): string {
	let out = normQuery;
	for (const [en, es] of Object.entries(EN_TO_ES)) {
		if (out.includes(en)) {
			out = `${out} ${es}`;
		}
	}
	return out;
}

function extractExclusions(norm: string): string[] {
	const excluded: string[] = [];
	const re = /\b(?:sin|without|no lleve|no tenga)\s+([a-z0-9]+)/g;
	let m: RegExpExecArray | null;
	while ((m = re.exec(norm)) !== null) {
		const word = EN_TO_ES[m[1]] ?? m[1];
		if (word.length >= 3) excluded.push(word);
	}
	return excluded;
}

function extractMaxMinutes(norm: string): number | null {
	const m = norm.match(/\b(\d{1,2})\s*(?:min|minutos|minutes)\b/);
	if (m) return Number.parseInt(m[1], 10);
	if (/\b(rapido|rapida|rapidas|express|quick|fast|poco tiempo)\b/.test(norm)) {
		return 25;
	}
	return null;
}

export interface SearchOutcome {
	recipes: RecipeCardItem[];
	message: string;
	confident: boolean;
	intentMatched: boolean;
}

export function searchRecipesDeterministic(
	rawQuery: string,
	catalog: IndexedRecipe[],
	lang: "es" | "en",
): SearchOutcome {
	const isEn = lang === "en";
	const baseNorm = normalize(rawQuery);
	const norm = translateQueryToEs(baseNorm);

	const exclusions = extractExclusions(norm);
	const maxMinutes = extractMaxMinutes(norm);

	const wantsDinner = /\b(cenar|cena|cenas|salado|salada|comida|comer|almuerzo|dinner|lunch)\b/.test(
		norm,
	);
	const wantsSweet = /\b(dulce|dulces|postre|postres|tarta|bizcocho|galleta|galletas|cheesecake|chocolate|dessert|sweet)\b/.test(
		norm,
	);
	const wantsBreakfast = /\b(desayuno|desayunos|merienda|meriendas|snack|snacks|breakfast)\b/.test(
		norm,
	);
	const wantsAirFryer = /\b(air\s*fryer|airfryer|freidora)\b/.test(norm);

	// Content keywords excluding stopwords, meal words, and excluded words
	const excludeSet = new Set(exclusions);
	const mealWords = new Set([
		"cenar",
		"cena",
		"cenas",
		"dulce",
		"dulces",
		"postre",
		"postres",
		"desayuno",
		"desayunos",
		"merienda",
		"rapido",
		"rapida",
		"rapidas",
		"ligero",
		"ligera",
		"saludable",
		"sin",
		"no",
		"se",
		"air",
		"fryer",
		"airfryer",
		"freidora",
		"min",
		"minutos",
	]);
	const keywords = norm
		.split(/\s+/)
		.filter(
			(w) =>
				w.length >= 3 &&
				!STOPWORDS.has(w) &&
				!mealWords.has(w) &&
				!excludeSet.has(w) &&
				!/^\d+$/.test(w),
		);

	// Apply strict exclusions first
	let pool = catalog.filter((r) => {
		for (const ex of exclusions) {
			if (r.normTitle.includes(ex) || r.normIngredients.includes(ex)) {
				return false;
			}
		}
		return true;
	});
	if (pool.length === 0) pool = catalog;

	const isSweetCat = (r: IndexedRecipe) =>
		/\b(postre|dulce|reposteria|tarta|galleta)\b/.test(r.normCategory) ||
		/\b(cheesecake|tarta|galleta|bizcocho|brownie|cookie|muffin|flan|helado|chocolate)\b/.test(
			r.normTitle,
		);

	const isBreakfastCat = (r: IndexedRecipe) =>
		/\b(desayuno|merienda|snack|brunch)\b/.test(r.normCategory);

	const scored = pool.map((r) => {
		let score = 0;
		let kwHits = 0;

		for (const kw of keywords) {
			if (r.normTitle.includes(kw)) {
				score += 8;
				kwHits++;
			} else if (r.normCategory.includes(kw)) {
				score += 5;
				kwHits++;
			} else if (r.normIngredients.includes(kw)) {
				score += 4;
				kwHits++;
			} else if (r.normSteps.includes(kw)) {
				score += 1.5;
				kwHits++;
			}
		}

		if (wantsAirFryer) {
			if (
				r.normTitle.includes("air fryer") ||
				r.normTitle.includes("airfryer") ||
				r.normSteps.includes("air fryer") ||
				r.normSteps.includes("freidora")
			) {
				score += 7;
			}
		}

		if (wantsSweet) {
			if (isSweetCat(r)) score += 6;
			else score -= 3;
		} else if (wantsBreakfast) {
			if (isBreakfastCat(r)) score += 6;
		} else if (wantsDinner) {
			if (isSweetCat(r)) score -= 6;
			else score += 4;
		}

		if (maxMinutes !== null && r.totalMinutes > 0) {
			if (r.totalMinutes <= maxMinutes) score += 3;
			else if (r.totalMinutes > maxMinutes + 20) score -= 2;
		}

		// Slight deterministic variety tie-breaker using query hash + id
		let tie = 0;
		for (let i = 0; i < r.id.length; i++) tie = (tie * 31 + r.id.charCodeAt(i)) % 97;
		return { recipe: r, score, kwHits, tie };
	});

	scored.sort((a, b) => b.score - a.score || b.tie - a.tie);

	const hasSpecificKeywords = keywords.length > 0;
	const best = scored[0];
	const hasMealOrTechniqueIntent =
		wantsDinner || wantsSweet || wantsBreakfast || wantsAirFryer || maxMinutes !== null;

	// If user asked for specific ingredient/dish keywords, require at least one real keyword hit
	const confident = hasSpecificKeywords
		? Boolean(best && best.kwHits > 0 && best.score >= 4)
		: Boolean(best && hasMealOrTechniqueIntent && best.score > 0);

	const top3 = scored.slice(0, 3).map((s) => toPublicCard(s.recipe));

	let message: string;
	if (confident) {
		if (wantsDinner && !hasSpecificKeywords) {
			message = isEn
				? "For an easy, tasty dinner tonight, here are 3 ideas from my recipe book:"
				: "Para cenar hoy sin complicarte, te propongo estas 3 recetas de mi recetario:";
		} else if (wantsSweet && !hasSpecificKeywords) {
			message = isEn
				? "Craving something sweet? These 3 desserts are super easy to make:"
				: "Si te apetece algo dulce, estas 3 opciones salen solas:";
		} else if (wantsBreakfast && !hasSpecificKeywords) {
			message = isEn
				? "Here are 3 quick breakfast & snack ideas from recetaspati.com:"
				: "Aquí tienes 3 ideas ricas para desayunar o merendar:";
		} else if (wantsAirFryer && !hasSpecificKeywords) {
			message = isEn
				? "Here are 3 recipes you can make straight in the air fryer:"
				: "Estas 3 recetas te quedan espectaculares en air fryer:";
		} else {
			message = isEn
				? "Here are the best matching recipes I have on recetaspati.com:"
				: "Estas son las recetas de mi recetario que mejor encajan con lo que buscas:";
		}
	} else {
		message = isEn
			? "I don't have that exact recipe yet, but here are 3 real ideas from recetaspati.com you might like:"
			: "Todavía no tengo esa receta exacta publicada, pero aquí van 3 ideas reales de mi recetario que te pueden gustar:";
	}

	return {
		recipes: top3,
		message,
		confident,
		intentMatched: confident || hasMealOrTechniqueIntent,
	};
}
