export interface KnowledgeEntry {
	id: string;
	title: string;
	url: string;
	keywords: string[];
	summary: string;
}

export interface RelatedLink {
	title: string;
	url: string;
}

export const PROFILE_CORE = `Alejandro Ramírez Jiménez (Málaga, España · alerami.com · alejandroramirezj95@gmail.com · github.com/alejandroramirezj · linkedin.com/in/alejandro-ramirez-jimenez).
Rol: Technical Product Manager & Product Builder — APIs, Identidad/Auth, Microfrontends, IA Aplicada y Cloudflare.
Resumen: Casi 4 años en Clevergy llevando todo el producto de plataforma (APIs, microfrontends, integraciones y migraciones con ERPs para clientes enterprise como Naturgy o Repsol) junto a ~10 desarrolladores (de 8 a ~25 personas, 30+ clientes B2B, €500k ARR).
Además de PM, construye herramientas funcionales y prototipos con IA (Clevergy Playground, Blurgy, Solar-Pack, webs de contratación, Churn Analysis) gastando 0 sprints de ingeniería.
Antes: Encargado de Innovación y ERP en Paragon Solar (2021–2023, Odoo ERP), PM de APIs Financieras en Netinvet (2020–2022, API de Informa, ~100 instalaciones financiadas con BNP Paribas, Cetelem y BBVA) y fundador de El Universitaurio (2017–2021, 1.000 pulseras NFC, aceleradora EOI Lisboa).
Estudios: Máster en Tecnologías y Procesos de Negocio (ETSIIT, UGR) y Grado en ADE (UGR).`;

export const KNOWLEDGE_ENTRIES: KnowledgeEntry[] = [
	{
		id: "clevergy-labs",
		title: "Clevergy Labs (5 tools)",
		url: "https://alerami.com/es/proyectos/clevergy-tools",
		keywords: [
			"clevergy",
			"pm",
			"sprints",
			"herramientas",
			"labs",
			"validaste",
			"validar",
			"prototipos",
			"tools",
			"producto",
			"trabajo",
		],
		summary:
			"En Clevergy monté 5 herramientas fuera de sprints de ingeniería: 2 en producción (Clevergy Playground en docs.clever.gy y Blurgy integrado en el portal de operaciones) y 3 de validación rápida con clientes (Webs de contratación a medida en contratacion.pages.dev, Solar-Pack en solar-pack.pages.dev y Churn Analysis en Firebase/GCP). Sirvieron para decidir con datos reales qué llevar al producto core y qué descartar sin gastar tiempo de desarrollo.",
	},
	{
		id: "clevergy-playground",
		title: "Clevergy Playground",
		url: "https://docs.clever.gy/playground",
		keywords: [
			"playground",
			"api",
			"apis",
			"jwt",
			"microfrontend",
			"microfrontends",
			"login",
			"auth",
			"magic",
			"partner",
			"partners",
			"docs",
			"integracion",
			"clevergy",
		],
		summary:
			"Clevergy Playground (docs.clever.gy/playground): herramienta en producción que construí para que partners y desarrolladores prueben e integren los microfrontends y la API de Clevergy arrastrando módulos, cambiando estilos y copiando HTML/CSS y peticiones con JWT para evitar el doble login. También llevé con ingeniería magic link, recuperación de cuenta, rate limits y RGPD.",
	},
	{
		id: "blurgy",
		title: "Blurgy (RGPD)",
		url: "https://alerami.com/es/proyectos/blurgy",
		keywords: [
			"blurgy",
			"rgpd",
			"gdpr",
			"privacidad",
			"extension",
			"chrome",
			"demos",
			"anonimizar",
			"clevergy",
		],
		summary:
			"Blurgy: extensión de Chrome (MV3 + MutationObserver en TypeScript) que programé para anonimizar en tiempo real datos sensibles de clientes durante demos comerciales. Tuvo tanta adopción interna que pasó a ser parte nativa del portal de operaciones de Clevergy.",
	},
	{
		id: "solar-pack",
		title: "Solar-Pack",
		url: "https://solar-pack.pages.dev",
		keywords: [
			"solar",
			"bateria",
			"baterias",
			"pvpc",
			"omie",
			"algoritmo",
			"energia",
			"simulador",
			"clevergy",
		],
		summary:
			"Solar-Pack (solar-pack.pages.dev): simulador interactivo en Cloudflare Pages por provincia, perfil de consumo y tarifa (PVPC/OMIE/Fija) que compara hora a hora el ahorro de paneles, batería estándar y el algoritmo inteligente de Clevergy. Validó que los clientes querían comprar el algoritmo (hoy integrado en el portal) y no otro simulador externo.",
	},
	{
		id: "recetas-pati",
		title: "Recetas Pati",
		url: "https://recetaspati.com",
		keywords: [
			"recetas",
			"pati",
			"recetaspati",
			"numeros",
			"visitas",
			"metricas",
			"seo",
			"tiktok",
			"colabs",
			"colaboraciones",
			"media",
			"kit",
			"dinero",
			"ingresos",
		],
		summary:
			"Recetas Pati (recetaspati.com): plataforma con 73 recetas en vivo, ~5.300 visitas/mes (~250/día, 9,1K visitantes en Cloudflare Analytics) y un asistente de IA que redacta borradores desde enlaces de TikTok con fotogramas reales para que Pati solo revise y publique. Además creé su Media Kit (porfolio.recetaspati.com) con capturas reales de Instagram Insights, con el que ya cerró 2 colaboraciones pagadas de 1.000 € cada una.",
	},
	{
		id: "perretex-eink",
		title: "Perretex & Marco E-Ink",
		url: "https://alerami.com/es/proyectos/album-perros-eink",
		keywords: [
			"perretex",
			"perro",
			"perros",
			"eink",
			"e-ink",
			"tinta",
			"hardware",
			"m5stack",
			"iot",
			"pokedex",
			"razas",
			"d1",
			"r2",
			"supabase",
		],
		summary:
			"Perretex (perretex.com): Pokédex de perros callejeros reales con 383 perros y 84 razas, migrada de Supabase a Cloudflare D1 + R2 con API REST pública. Además conecté un marco físico de tinta electrónica (M5Stack PaperDIY) por Wi-Fi a esa API para que, al pulsar un botón físico, descargue una foto optimizada en escala de grises, la pinte en la pantalla E-Ink y duerma para ahorrar batería.",
	},
	{
		id: "team-retreats",
		title: "Retreats (8 regalos)",
		url: "https://alerami.com/es/proyectos/team-retreats",
		keywords: [
			"retreat",
			"retreats",
			"regalos",
			"wally",
			"cromos",
			"carnets",
			"figuras",
			"3d",
			"bambu",
			"meshy",
			"juego",
			"game",
			"arcade",
			"equipo",
			"cultura",
		],
		summary:
			"Retreats de equipo (8 ediciones para 21 compañeros): combino siempre regalo físico + web interactiva. Incluyen 50 cromos coleccionables, 21 figuras 3D modeladas con Meshy e impresas en Bambu Lab A1 pintadas a mano con QR hacia visor 3D/AR, un libro impreso de 24 páginas estilo ¿Dónde está Wally? (¿Dónde están los Clevergitos?) con flipbook 3D WebGL, y Clevergy Game (arcade multijugador de 5 mundos y 19 personajes con carnés físicos QR).",
	},
	{
		id: "shrek-mimo",
		title: "Fiesta Shrek & MiMo",
		url: "https://shrek-atn.pages.dev",
		keywords: [
			"shrek",
			"disfraces",
			"anonimo",
			"anonimos",
			"localstorage",
			"mimo",
			"listas",
			"spoilers",
			"cloudflare",
			"d1",
		],
		summary:
			"Fiesta Shrek (shrek-atn.pages.dev): web mobile-first en Cloudflare Workers + D1 para reservar entre 49 disfraces sin login ni spoilers usando un ID anónimo en localStorage (ni el organizador sabe quién eligió cada personaje). MiMo: listas de regalos colaborativas con scraper OpenGraph en Worker y permisos asimétricos para que el dueño no vea qué le compraron.",
	},
	{
		id: "cloudflare-mcp-mfe",
		title: "Cloudflare, MCP y Microfrontends",
		url: "https://microfrontends-hub.pages.dev",
		keywords: [
			"cloudflare",
			"workers",
			"mcp",
			"ia",
			"ai",
			"microfrontends",
			"shadow",
			"dom",
			"arquitectura",
			"stack",
			"tecnologia",
			"strava",
			"github",
			"analytics",
		],
		summary:
			"Trabajo muchísimo con el ecosistema de Cloudflare (Workers, Pages, D1, R2, Workers AI, Service Bindings, Rulesets). He montado un servidor MCP Streamable HTTP en alerami.com/api/mcp y una plataforma propia de 12+ microfrontends reales con Web Components + Shadow DOM (sin iframes) enrutados con Cloudflare Workers Service Bindings (microfrontends-hub.pages.dev).",
	},
	{
		id: "experience-erp",
		title: "Experiencia y ERPs",
		url: "https://alerami.com",
		keywords: [
			"experiencia",
			"cv",
			"curriculum",
			"erp",
			"odoo",
			"sap",
			"paragon",
			"netinvet",
			"universitaurio",
			"nfc",
			"contacto",
			"email",
			"linkedin",
			"github",
			"estudios",
			"carrera",
		],
		summary:
			"Experiencia: ~4 años en Clevergy (PM de plataforma, APIs, microfrontends y migraciones con 3 ERPs para Naturgy/Repsol), 2 años en Paragon Solar (implantación integral de Odoo ERP), 2 años en Netinvet (APIs financieras con Informa y financiación con BNP Paribas/Cetelem/BBVA) y fundador de El Universitaurio (1.000 pulseras NFC, EOI Lisboa).",
	},
];

function normalize(input: string): string {
	return input
		.toLowerCase()
		.normalize("NFD")
		.replace(/[\u0300-\u036f]/g, "")
		.replace(/[^a-z0-9\s-]/g, " ");
}

export function pickRelevantContext(query: string): {
	contextText: string;
	links: RelatedLink[];
} {
	const normQuery = normalize(query);
	const words = normQuery.split(/\s+/).filter((w) => w.length > 2);

	const scored = KNOWLEDGE_ENTRIES.map((entry) => {
		let score = 0;
		for (const kw of entry.keywords) {
			if (normQuery.includes(kw)) score += 3;
			for (const w of words) {
				if (kw === w) score += 2;
				else if (kw.startsWith(w) || w.startsWith(kw)) score += 1;
			}
		}
		return { entry, score };
	}).sort((a, b) => b.score - a.score);

	const matched = scored.filter((s) => s.score > 0).slice(0, 3);
	const chosen =
		matched.length > 0
			? matched.map((m) => m.entry)
			: [KNOWLEDGE_ENTRIES[0], KNOWLEDGE_ENTRIES[4], KNOWLEDGE_ENTRIES[5]];

	const contextText = chosen.map((e) => `- ${e.title}: ${e.summary}`).join("\n");
	const links: RelatedLink[] = chosen.slice(0, 2).map((e) => ({
		title: e.title,
		url: e.url,
	}));

	return { contextText, links };
}
