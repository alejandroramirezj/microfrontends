import type { RelatedLink } from "./knowledge";

export interface MfeBindings {
	MFE_STRAVA?: Fetcher;
	MFE_ANALYTICS?: Fetcher;
	MFE_GITHUB_ACTIVITY?: Fetcher;
}

export type LiveCard =
	| {
			kind: "strava";
			totalKm: number;
			totalActivities: number;
			periodLabel: string;
			sportLabel: string;
			latestName?: string;
			latestKm?: number;
			latestPace?: string;
			polyline: Array<[number, number]>;
			mfeName: "strava";
			mfeAttrs: Record<string, string>;
	  }
	| {
			kind: "analytics";
			label: string;
			domain: string;
			favicon?: string | null;
			totalVisits: number;
			totalViews: number;
			period: string;
			trendPct: number | null;
			points: number[];
			mfeName: "analytics";
			mfeAttrs: Record<string, string>;
	  }
	| {
			kind: "github";
			total: number;
			currentStreak: number;
			longestStreak: number;
			activeDays: number;
			mfeName: "github-activity";
			mfeAttrs: Record<string, string>;
	  }
	| {
			kind: "mfe-embed";
			title: string;
			subtitle: string;
			mfeName: string;
			mfeAttrs: Record<string, string>;
	  };

export interface InstantMfeAnswer {
	text: string;
	card: LiveCard;
	links?: RelatedLink[];
}

function normalize(input: string): string {
	return input
		.toLowerCase()
		.normalize("NFD")
		.replace(/[\u0300-\u036f]/g, "")
		.replace(/[^a-z0-9\s-]/g, " ")
		.replace(/\s+/g, " ")
		.trim();
}

function hasAny(norm: string, words: string[]): boolean {
	return words.some((w) => {
		if (w.includes(" ")) return norm.includes(w);
		return new RegExp(`\\b${w}`).test(norm);
	});
}

function formatNumEs(n: number): string {
	return new Intl.NumberFormat("es-ES", {
		maximumFractionDigits: 1,
	}).format(n);
}

function formatCompact(n: number): string {
	if (n >= 1000) {
		return `${(n / 1000).toFixed(1).replace(".", ",")}K`;
	}
	return String(n);
}

export async function resolveLiveMfeQuery(
	query: string,
	lang: "es" | "en",
	env: MfeBindings,
): Promise<InstantMfeAnswer | null> {
	const norm = normalize(query);
	const isEn = lang === "en";

	// 1. STRAVA (running, cycling, km, sport)
	if (
		hasAny(norm, [
			"corres",
			"correr",
			"corriendo",
			"corrido",
			"running",
			"run",
			"ran",
			"strava",
			"kilometros",
			"kilometers",
			"km",
			"miles",
			"bici",
			"ciclismo",
			"cycling",
			"bike",
			"deporte",
			"entrenas",
			"entreno",
			"workout",
			"workouts",
			"maraton",
			"marathon",
		])
	) {
		const period = hasAny(norm, ["semana", "week", "7 dias", "7 days"])
			? "week"
			: hasAny(norm, ["mes", "month", "30 dias", "30 days"])
				? "month"
				: "year";
		const sport = hasAny(norm, ["bici", "ciclismo", "ride", "cycling", "bike"])
			? "ride"
			: hasAny(norm, ["corres", "correr", "corriendo", "corrido", "running", "run", "ran"])
				? "run"
				: "all";

		let totalKm = 0;
		let totalActivities = 0;
		let latestName: string | undefined;
		let latestKm: number | undefined;
		let latestPace: string | undefined;
		let polyline: Array<[number, number]> = [];

		if (env.MFE_STRAVA) {
			try {
				const res = await env.MFE_STRAVA.fetch(
					`https://internal/api/stats?period=${period}&sport=${sport}`,
				);
				if (res.ok) {
					const data = (await res.json()) as {
						totalKm?: number;
						totalActivities?: number;
						latest?: {
							name?: string;
							km?: number;
							pace?: string;
							polyline?: Array<[number, number]>;
						} | null;
					};
					totalKm = data.totalKm ?? 0;
					totalActivities = data.totalActivities ?? 0;
					latestName = data.latest?.name;
					latestKm = data.latest?.km;
					latestPace = data.latest?.pace;
					polyline = data.latest?.polyline ?? [];
				}
			} catch {
				// fallback cleanly below
			}
		}

		const periodLabel = isEn
			? period === "week"
				? "Last 7 days"
				: period === "month"
					? "Last 30 days"
					: "This year"
			: period === "week"
				? "Últimos 7 días"
				: period === "month"
					? "Últimos 30 días"
					: "Este año";

		const sportLabel = isEn
			? sport === "run"
				? "Running"
				: sport === "ride"
					? "Cycling"
					: "All sports"
			: sport === "run"
				? "Running"
				: sport === "ride"
					? "Ciclismo"
					: "Strava";

		const latestSuffix = latestName
			? isEn
				? ` My latest session was "${latestName}" (${formatNumEs(latestKm ?? 0)} km${latestPace ? ` · ${latestPace}` : ""}).`
				: ` Mi última salida fue "${latestName}" (${formatNumEs(latestKm ?? 0)} km${latestPace ? ` · ${latestPace}` : ""}).`
			: "";

		const text = isEn
			? `In ${periodLabel.toLowerCase()} I've logged **${formatNumEs(totalKm)} km** across **${totalActivities} activities** on Strava.${latestSuffix}`
			: `${period === "year" ? "Este año" : period === "month" ? "En los últimos 30 días" : "Esta semana"} llevo **${formatNumEs(totalKm)} km** en **${totalActivities} actividades** registradas en Strava.${latestSuffix}`;

		const mfeAttrs: Record<string, string> = {};
		if (period !== "year") mfeAttrs.period = period;
		if (sport !== "all") mfeAttrs.sport = sport;

		return {
			text,
			card: {
				kind: "strava",
				totalKm,
				totalActivities,
				periodLabel,
				sportLabel,
				latestName,
				latestKm,
				latestPace,
				polyline,
				mfeName: "strava",
				mfeAttrs,
			},
		};
	}

	// 2. ANALYTICS (Cloudflare Web Analytics)
	if (
		hasAny(norm, [
			"visitas",
			"visitantes",
			"trafico",
			"traffic",
			"visitors",
			"visits",
			"pageviews",
			"analytics",
			"audiencia",
			"vistas",
			"numeros reales de recetas",
			"metricas de recetas",
			"recetas pati traffic",
			"real traffic",
		])
	) {
		const site = hasAny(norm, ["alerami"])
			? "alerami"
			: hasAny(norm, ["perretex"])
				? "perretex"
				: hasAny(norm, ["todas", "webs", "sitios", "all sites", "all websites"])
					? "all"
					: "recetaspati";
		const period = hasAny(norm, ["7 dias", "7 days", "semana", "week", "7d"])
			? "7d"
			: hasAny(norm, ["14 dias", "14 days", "14d"])
				? "14d"
				: hasAny(norm, ["90 dias", "90 days", "3 meses", "3 months", "90d"])
					? "90d"
					: "30d";

		let label = site === "all" ? "Todas mis webs" : "Recetas Pati";
		let domain = site === "all" ? "Cloudflare Analytics" : `${site}.com`;
		let favicon: string | null = null;
		let totalVisits = 0;
		let totalViews = 0;
		let trendPct: number | null = null;
		let points: number[] = [];

		if (env.MFE_ANALYTICS) {
			try {
				const res = await env.MFE_ANALYTICS.fetch(
					`https://internal/api/views?site=${site}&period=${period}`,
				);
				if (res.ok) {
					const data = (await res.json()) as {
						site?: { label?: string; domain?: string; favicon?: string | null };
						totalVisits?: number;
						totalViews?: number;
						trendPct?: number | null;
						series?: Array<{ visits?: number }>;
					};
					label = data.site?.label ?? label;
					domain = data.site?.domain ?? domain;
					favicon = data.site?.favicon ?? null;
					totalVisits = data.totalVisits ?? 0;
					totalViews = data.totalViews ?? 0;
					trendPct = data.trendPct ?? null;
					points = (data.series ?? []).map((p) => p.visits ?? 0);
				}
			} catch {
				// fallback cleanly
			}
		}

		const daysNum = period.replace("d", "");
		const extraRecetas =
			site === "recetaspati"
				? isEn
					? " Plus we closed 2 paid brand deals (€1,000 each) with its Media Kit."
					: " Además cerramos 2 colaboraciones de **1.000 €** con su Media Kit."
				: "";

		const text = isEn
			? `**${label}** has **${formatCompact(totalVisits)} unique visitors** (${formatCompact(totalViews)} pageviews) in the last ${daysNum} days on Cloudflare.${extraRecetas}`
			: `**${label}** lleva **${formatCompact(totalVisits)} visitantes únicos** (${formatCompact(totalViews)} páginas vistas) en los últimos ${daysNum} días según Cloudflare.${extraRecetas}`;

		const mfeAttrs: Record<string, string> = {};
		if (site !== "recetaspati") mfeAttrs.site = site;
		if (period !== "30d") mfeAttrs.period = period;

		return {
			text,
			card: {
				kind: "analytics",
				label,
				domain,
				favicon,
				totalVisits,
				totalViews,
				period,
				trendPct,
				points,
				mfeName: "analytics",
				mfeAttrs,
			},
		};
	}

	// 3. GITHUB ACTIVITY
	if (
		hasAny(norm, [
			"github",
			"commits",
			"contribuciones",
			"contributions",
			"programas",
			"coding",
			"racha",
			"streak",
			"actividad",
			"activity",
		])
	) {
		let total = 0;
		let currentStreak = 0;
		let longestStreak = 0;
		let activeDays = 0;

		if (env.MFE_GITHUB_ACTIVITY) {
			try {
				const res = await env.MFE_GITHUB_ACTIVITY.fetch(
					"https://internal/api/contributions?user=alejandroramirezj",
				);
				if (res.ok) {
					const data = (await res.json()) as {
						total?: number;
						currentStreak?: number;
						longestStreak?: number;
						activeDays?: number;
					};
					total = data.total ?? 0;
					currentStreak = data.currentStreak ?? 0;
					longestStreak = data.longestStreak ?? 0;
					activeDays = data.activeDays ?? 0;
				}
			} catch {
				// fallback cleanly
			}
		}

		const text = isEn
			? `In the last year I've logged **${formatNumEs(total)} GitHub contributions** across **${activeDays} active days** (longest streak: ${longestStreak} days).`
			: `En el último año llevo **${formatNumEs(total)} contribuciones en GitHub** en **${activeDays} días activos** (mejor racha: ${longestStreak} días).`;

		return {
			text,
			card: {
				kind: "github",
				total,
				currentStreak,
				longestStreak,
				activeDays,
				mfeName: "github-activity",
				mfeAttrs: {},
			},
		};
	}

	// 4. RECETAS PATI (interactive recipe widget — ES & EN)
	if (
		hasAny(norm, [
			"receta",
			"recetas",
			"recipe",
			"recipes",
			"boniato",
			"sweet potato",
			"cenar",
			"dinner",
			"postre",
			"postres",
			"dessert",
			"desserts",
			"cheesecake",
			"cocinar",
			"cook",
			"cooking",
			"galletas",
			"cookies",
			"air fryer",
		])
	) {
		const ingredientMap: Array<[string, string, string]> = [
			["sweet potato", "boniato", "sweet potato"],
			["boniato", "boniato", "sweet potato"],
			["chicken", "pollo", "chicken"],
			["pollo", "pollo", "chicken"],
			["salmon", "salmon", "salmon"],
			["oats", "avena", "oats"],
			["avena", "avena", "oats"],
			["chocolate", "chocolate", "chocolate"],
			["avocado", "aguacate", "avocado"],
			["aguacate", "aguacate", "avocado"],
			["egg", "huevo", "egg"],
			["huevo", "huevo", "egg"],
			["tuna", "atun", "tuna"],
			["atun", "atun", "tuna"],
			["zucchini", "calabacin", "zucchini"],
			["calabacin", "calabacin", "zucchini"],
			["potato", "patata", "potato"],
			["patata", "patata", "potato"],
			["cheesecake", "cheesecake", "cheesecake"],
			["cookies", "galletas", "cookies"],
			["galletas", "galletas", "cookies"],
			["pasta", "pasta", "pasta"],
			["rice", "arroz", "rice"],
			["arroz", "arroz", "rice"],
			["lentils", "lentejas", "lentils"],
			["lentejas", "lentejas", "lentils"],
		];
		const matchedIng = ingredientMap.find(([pattern]) => norm.includes(pattern));
		const isPostres = hasAny(norm, ["postre", "postres", "dulce", "dessert", "desserts"]);

		const mfeAttrs: Record<string, string> = {};
		if (matchedIng) mfeAttrs.query = matchedIng[1];
		else if (isPostres) mfeAttrs.category = "Postres";

		const displayIng = matchedIng ? (isEn ? matchedIng[2] : matchedIng[1]) : null;

		const text = isEn
			? displayIng
				? `Here are live recipes with **${displayIng}** straight from **recetaspati.com**:`
				: "Here's an interactive recipe straight from **recetaspati.com** (73 live recipes, built with an AI TikTok-to-draft workflow):"
			: displayIng
				? `Aquí tienes recetas con **${displayIng}** sacadas en vivo de **recetaspati.com**:`
				: "Aquí tienes una receta interactiva de **recetaspati.com** (73 recetas en vivo, con asistente de IA para sacar borradores desde TikTok):";

		return {
			text,
			card: {
				kind: "mfe-embed",
				title: displayIng
					? isEn
						? `Recipes with ${displayIng}`
						: `Recetas con ${displayIng}`
					: isPostres
						? isEn
							? "Desserts · Recetas Pati"
							: "Postres · Recetas Pati"
						: "Recetas Pati",
				subtitle: isEn
					? "recetaspati.com · Interactive"
					: "recetaspati.com · Interactivo",
				mfeName: "recetaspati",
				mfeAttrs,
			},
		};
	}

	// 5. PERRETEX (dogs & E-Ink — ES & EN)
	if (
		hasAny(norm, [
			"perretex",
			"perro",
			"perros",
			"dog",
			"dogs",
			"puppy",
			"bulldog",
			"galgo",
			"podenco",
			"e-ink",
			"eink",
			"e ink",
			"tinta electronica",
		])
	) {
		const breeds = [
			"bulldog",
			"galgo",
			"podenco",
			"golden",
			"beagle",
			"chihuahua",
			"teckel",
			"labrador",
			"border",
		];
		const foundBreed = breeds.find((b) => norm.includes(b));
		const mfeAttrs: Record<string, string> = {};
		if (foundBreed) mfeAttrs.breed = foundBreed;

		const isEink = hasAny(norm, ["e-ink", "eink", "tinta", "marco", "m5stack"]);
		const text = isEink
			? isEn
				? "I connected a physical **M5Stack PaperDIY E-Ink frame** to Perretex's public REST API on Cloudflare D1 + R2: pressing the button fetches a random dog, renders it in grayscale, and sleeps to save battery."
				: "Conecté un marco físico de tinta electrónica (**M5Stack PaperDIY**) a la API pública de **Perretex** en Cloudflare D1 + R2: al pulsar el botón descarga un perro aleatorio en escala de grises y duerme para ahorrar batería."
			: isEn
				? "**Perretex** is my real-life dog Pokédex (**383 dogs, 84 breeds**) on Cloudflare D1 + R2 with a public REST API. Try it live:"
				: "**Perretex** es mi Pokédex de perros callejeros reales (**383 perros y 84 razas**) en Cloudflare D1 + R2 con API pública. Pruébalo en vivo:";

		return {
			text,
			card: {
				kind: "mfe-embed",
				title: foundBreed ? `Perretex · ${foundBreed}` : "Perretex",
				subtitle: "383 perros · 84 razas en vivo",
				mfeName: "perretex",
				mfeAttrs,
			},
		};
	}

	// 6. WALLY BOOK
	if (hasAny(norm, ["wally", "waldo", "clevergitos", "libro de wally", "wally book", "flipbook"])) {
		return {
			text: isEn
				? "I created a **24-page printed Where's Wally book** with all 21 teammates hidden inside, plus this interactive **3D WebGL hardcover** with a magnifying loupe:"
				: "Hice un **libro impreso de 24 páginas** al estilo *¿Dónde está Wally?* con los 21 compañeros del equipo escondidos, y este **visor 3D WebGL con lupa** para buscarlos:",
			card: {
				kind: "mfe-embed",
				title: "¿Dónde están los Clevergitos?",
				subtitle: "Libro 3D interactivo · 24 páginas",
				mfeName: "wally",
				mfeAttrs: {},
			},
		};
	}

	// 7. CLEVERGY GAME
	if (hasAny(norm, ["videojuego", "video game", "videogame", "arcade", "gameboy", "clevergy game", "tu juego"])) {
		return {
			text: isEn
				? "**Clevergy Game** is a 5-world web arcade I built for our team retreat with 19 teammates as playable characters and a live Cloudflare D1 leaderboard:"
				: "**Clevergy Game** es un arcade web de 5 mundos y 19 compañeros jugables que monté para un retreat de equipo, con ranking en vivo en Cloudflare D1:",
			card: {
				kind: "mfe-embed",
				title: "Clevergy Game",
				subtitle: "5 mundos · Ranking en vivo",
				mfeName: "clevergy-game",
				mfeAttrs: {},
			},
		};
	}

	// 8. SHREK
	if (hasAny(norm, ["shrek", "disfraz", "disfraces", "costume", "costumes"])) {
		return {
			text: isEn
				? "**Fiesta Shrek** lets 49 guests reserve costumes anonymously via `localStorage` + Cloudflare D1 with zero login and zero spoilers—even I don't know who picked what:"
				: "**Fiesta Shrek** permite reservar entre **49 disfraces** de forma anónima con `localStorage` y Cloudflare D1 sin login ni spoilers (ni el organizador sabe quién eligió qué):",
			card: {
				kind: "mfe-embed",
				title: "Fiesta Shrek",
				subtitle: "49 personajes · Reservas en D1",
				mfeName: "shrek",
				mfeAttrs: {},
			},
		};
	}

	// 9. CARNETS / CROMOS / 3D FIGURE
	if (
		hasAny(norm, [
			"carnets",
			"carnet clevergy",
			"carnet de clevergy",
			"carnet del retreat",
			"cromo",
			"cromos",
			"mosca 3d",
			"mosca boxeadora",
			"figura 3d",
			"figuras 3d",
		])
	) {
		const isCarnet = hasAny(norm, ["carnets", "carnet clevergy", "carnet de clevergy", "carnet del retreat"]);
		const is3d = hasAny(norm, ["mosca 3d", "mosca boxeadora", "figura 3d", "figuras 3d"]);
		const mfeName = isCarnet
			? "clevergy-carnets"
			: is3d
				? "alejandro-3d"
				: "clevergy-cards";
		const title = isCarnet
			? "Carnets Clevergy"
			: is3d
				? "Mosca Boxeadora 3D"
				: "Cromos Clevergy";

		return {
			text: isEn
				? `Part of the **8 physical + digital retreat gifts** I designed for my 21 teammates (cards, badges, 3D-printed figures with QR, Wally book, and arcade):`
				: `Es parte de las **8 ediciones de regalos físico + digitales** que he diseñado para los 21 compañeros de mi equipo (cromos, carnés QR, figuras 3D impresas en Bambu Lab, libro de Wally y arcade):`,
			card: {
				kind: "mfe-embed",
				title,
				subtitle: "Retreats de equipo · Interactivo",
				mfeName,
				mfeAttrs: {},
			},
		};
	}

	return null;
}
