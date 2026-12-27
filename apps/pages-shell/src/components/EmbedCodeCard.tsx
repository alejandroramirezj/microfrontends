import { Check, Copy, Search, Sparkle } from "lucide-react";
import { useState } from "react";
import { GalleryCard } from "@/components/ui/bento-card";
import { MICROFRONTENDS, ROUTER_BASE_URL } from "@/registry/microfrontends";

const EMBED_URL = `${ROUTER_BASE_URL}/embed.js`;

export type MfeParams = Record<string, string | undefined>;

export interface PresetOption {
	id: string;
	label: string;
	params: MfeParams;
}

export const PROFILE_PRESETS: PresetOption[] = [
	{ id: "es", label: "Español", params: {} },
	{ id: "en", label: "English", params: { lang: "en" } },
];

export const ASK_PRESETS: PresetOption[] = [
	{ id: "es", label: "Español", params: {} },
	{ id: "en", label: "English", params: { lang: "en" } },
	{ id: "compact", label: "Compacto", params: { layout: "compact", size: "md" } },
	{
		id: "lg",
		label: "Grande (lg)",
		params: { layout: "compact", size: "lg", "max-height": "580px" },
	},
];

export const PATI_ASK_PRESETS: PresetOption[] = [
	{ id: "default", label: "Por defecto", params: {} },
	{ id: "compact", label: "Web Pati (compact)", params: { layout: "compact" } },
	{ id: "cena", label: "Cena hoy", params: { question: "Oye, no sé qué cenar hoy" } },
	{ id: "dulce", label: "Dulce 15m", params: { question: "algo dulce en 15 min" } },
];

export const ALPS2ALPS_PRESETS: PresetOption[] = [
	{ id: "default", label: "Por defecto", params: {} },
	{ id: "madrid", label: "Desde Madrid", params: { origin: "Madrid" } },
	{ id: "malaga", label: "Desde Málaga", params: { origin: "Málaga" } },
	{ id: "en", label: "English", params: { lang: "en" } },
];

export const PERRETEX_PRESETS: PresetOption[] = [
	{ id: "random", label: "Aleatorio", params: {} },
	{ id: "bulldog", label: "Bulldog", params: { breed: "bulldog" } },
	{ id: "small", label: "Pequeños", params: { size: "pequeño" } },
	{ id: "young", label: "≤ 2 años", params: { "max-age": "2" } },
	{ id: "madrid", label: "Madrid", params: { zone: "Madrid" } },
];

export const RECETAS_PRESETS: PresetOption[] = [
	{ id: "random", label: "Aleatorio", params: {} },
	{ id: "boniato", label: "Boniato", params: { query: "boniato" } },
	{ id: "postres", label: "Postres", params: { category: "Postres" } },
	{
		id: "cheesecake",
		label: "1 receta",
		params: { slug: "cheesecake-de-lotus" },
	},
	{
		id: "multi",
		label: "Multi (2)",
		params: { slugs: "cheesecake-de-lotus,galletas-saludables-en-air-fryer" },
	},
];

export const WALLY_PRESETS: PresetOption[] = [
	{ id: "cover", label: "Portada", params: {} },
	{ id: "p6", label: "Pág. 6", params: { page: "6" } },
	{ id: "p12", label: "Pág. 12", params: { page: "12" } },
	{ id: "p20", label: "Pág. 20", params: { page: "20" } },
];

export const CARDS_PRESETS: PresetOption[] = [
	{ id: "mrbug", label: "Mr Bug", params: {} },
];

export const MODEL_3D_PRESETS: PresetOption[] = [
	{ id: "mosca", label: "Mosca", params: {} },
	{ id: "juan", label: "Juan", params: { model: "juan" } },
	{ id: "maca", label: "Maca", params: { model: "maca" } },
	{ id: "ana", label: "Ana", params: { model: "ana" } },
	{ id: "gonzalo", label: "Gonzalo", params: { model: "gonzalo" } },
];

export const GAME_PRESETS: PresetOption[] = [
	{ id: "default", label: "Todos (Menú)", params: {} },
	{ id: "w1", label: "La Oficina", params: { world: "1" } },
	{ id: "w7", label: "BoliBic Tag", params: { world: "7" } },
	{ id: "w8", label: "Pantano S.Juan", params: { world: "8" } },
	{ id: "w9", label: "La Integración", params: { world: "9" } },
];

export const ANALYTICS_PRESETS: PresetOption[] = [
	{ id: "recetaspati", label: "Recetas Pati (30d)", params: {} },
	{ id: "all", label: "Todas (30d)", params: { site: "all" } },
	{ id: "7d", label: "7 días", params: { site: "recetaspati", period: "7d" } },
	{ id: "alerami", label: "Alerami", params: { site: "alerami" } },
	{ id: "switcher", label: "Con selector", params: { "show-sites": "true" } },
];

export const SHREK_PRESETS: PresetOption[] = [
	{ id: "all", label: "Todos (49)", params: {} },
	{ id: "available", label: "Solo libres", params: { filter: "available" } },
	{ id: "shrek", label: "Shrek", params: { character: "1" } },
	{ id: "gato", label: "Gato con Botas", params: { character: "4" } },
];

export const GITHUB_PRESETS: PresetOption[] = [
	{ id: "dark", label: "Oscuro", params: {} },
	{ id: "light", label: "Claro", params: { theme: "light" } },
	{ id: "en", label: "English", params: { lang: "en" } },
];

export const STRAVA_PRESETS: PresetOption[] = [
	{ id: "year", label: "Este año", params: {} },
	{ id: "month", label: "30 días", params: { period: "month" } },
	{ id: "week", label: "7 días", params: { period: "week" } },
	{ id: "run", label: "Running", params: { sport: "run" } },
	{ id: "ride", label: "Ciclismo", params: { sport: "ride" } },
];

export const CARNETS_PRESETS: PresetOption[] = [
	{ id: "random", label: "Aleatorio (19)", params: {} },
	{ id: "alejandro", label: "Alejandro R.", params: { person: "alejandro-r" } },
	{ id: "maca", label: "Maca Tannus", params: { person: "maca-tannus" } },
	{ id: "manu", label: "Manu", params: { person: "manu" } },
	{ id: "gonzalo", label: "Gonzalo", params: { person: "gonzalo" } },
];

export const SITE_PREVIEW_SITES: Array<{ id: string; label: string; url: string }> = [
	{ id: "recetaspati", label: "Recetas Pati", url: "https://recetaspati.com" },
	{ id: "porfolio-recetaspati", label: "Portfolio Pati", url: "https://porfolio.recetaspati.com" },
	{ id: "alerami", label: "alerami.com", url: "https://alerami.com/es/" },
	{ id: "perretex", label: "Perretex", url: "https://perretex.com" },
	{ id: "mimo", label: "MiMo (Regalos)", url: "https://regalos.pages.dev" },
	{ id: "shrek", label: "Fiesta Shrek", url: "https://shrek-atn.pages.dev" },
	{ id: "bombardino", label: "Bombardino", url: "https://bombardino1.pages.dev" },
	{ id: "blurgy", label: "Blurgy", url: "https://blurgy.pages.dev" },
	{ id: "playground", label: "Clevergy Playground", url: "https://docs.clever.gy/playground" },
];

export const SITE_PREVIEW_DEVICES: Array<{ id: "both" | "desktop" | "mobile"; label: string }> = [
	{ id: "both", label: "Ambos (Desktop + Mobile)" },
	{ id: "desktop", label: "Desktop" },
	{ id: "mobile", label: "Mobile" },
];

export const SITE_PREVIEW_SIZES: Array<{ id: string; label: string; width: string }> = [
	{ id: "sm", label: "Compacto (380px)", width: "380px" },
	{ id: "md", label: "Mediano (560px)", width: "560px" },
	{ id: "lg", label: "Grande (760px)", width: "760px" },
	{ id: "full", label: "Ancho completo (100%)", width: "100%" },
];

export const SITE_PREVIEW_PRESETS: PresetOption[] = [
	{
		id: "recetaspati-both",
		label: "Recetas Pati · Ambos",
		params: { url: "https://recetaspati.com", device: "both" },
	},
];

function serializeAttrs(params: MfeParams): string {
	return Object.entries(params)
		.filter(([, v]) => Boolean(v && v.trim()))
		.map(([k, v]) => ` ${k}="${v}"`)
		.join("");
}

function buildHtmlSnippet(mfeName: string, params: MfeParams, previewWidth?: string): string {
	const attrs = serializeAttrs(params);
	const w = previewWidth || (params.device === "mobile" ? "260px" : "560px");
	const widthStyle = w === "100%" ? "width:100%" : `max-width:${w}`;
	const style =
		mfeName === "clevergy-carnets"
			? "max-width:420px;--mfe-aspect:5/4"
			: mfeName === "site-preview" && params.device === "mobile"
				? `${widthStyle};--mfe-aspect:9/19`
				: mfeName === "site-preview"
					? `${widthStyle};--mfe-aspect:16/10`
					: "max-width:380px";
	return `<script type="module" src="${EMBED_URL}"></script>
<mfe-widget name="${mfeName}"${attrs} style="${style}"></mfe-widget>`;
}

function buildAiPrompt(
	mfeName: string,
	title: string,
	params: MfeParams,
): string {
	const attrs = serializeAttrs(params);
	const extraParams =
		mfeName === "recetaspati"
			? `\nAtributos dinámicos opcionales (ideales para conectar con un input o respuesta de MCP):
- Aleatorio: <mfe-widget name="recetaspati"></mfe-widget>
- Una receta concreta: <mfe-widget name="recetaspati" slug="cheesecake-de-lotus"></mfe-widget>
- Varias recetas concretas (carrusel 1/N): <mfe-widget name="recetaspati" slugs="slug-1,slug-2,slug-3"></mfe-widget>
- Búsqueda por ingrediente/texto: <mfe-widget name="recetaspati" query="boniato"></mfe-widget>
- Filtro por categoría: <mfe-widget name="recetaspati" category="Postres"></mfe-widget>
Si cambias estos atributos dinámicamente (por ejemplo con setAttribute tras responder un MCP), el microfrontend se actualiza en vivo.\n`
			: mfeName === "perretex"
				? `\nAtributos de filtro opcionales:
- Por raza: <mfe-widget name="perretex" breed="bulldog-frances"></mfe-widget>
- Por tamaño: <mfe-widget name="perretex" size="pequeño"></mfe-widget> (pequeño | mediano | grande)
- Por edad exacta o rango: <mfe-widget name="perretex" age="3"></mfe-widget> o min-age="1" max-age="5"
- Por zona: <mfe-widget name="perretex" zone="Madrid"></mfe-widget>
- Se pueden combinar varios atributos a la vez y actualizarse dinámicamente con setAttribute.\n`
				: mfeName === "wally"
					? `\nAtributo opcional:
- Abrir directamente en una página concreta (1 a 24): <mfe-widget name="wally" page="12"></mfe-widget>
Al pulsar el libro se abre un visor interactivo a doble página con zoom y navegación con flechas del teclado.\n`
					: mfeName === "analytics"
						? `\nAtributos dinámicos opcionales:
- Web concreta (por defecto recetaspati): <mfe-widget name="analytics" site="recetaspati"></mfe-widget> (valores: recetaspati | alerami | perretex | regalos | solar-pack | all)
- Período de tiempo (por defecto 30d): <mfe-widget name="analytics" period="7d"></mfe-widget> (7d | 14d | 30d | 90d)
- Mostrar selector inferior de webs (oculto por defecto): show-sites="true"
- Tema claro/oscuro: theme="light" o theme="dark".\n`
						: mfeName === "shrek"
							? `\nAtributos opcionales:
- Solo disfraces libres: <mfe-widget name="shrek" filter="available"></mfe-widget>
- Empezar en un personaje por ID (1-49): <mfe-widget name="shrek" character="1"></mfe-widget>\n`
							: mfeName === "github-activity"
								? `\nAtributos opcionales:
- Usuario de GitHub (por defecto alejandroramirezj): <mfe-widget name="github-activity" user="alejandroramirezj"></mfe-widget>
- Tema claro/oscuro: theme="light" (ideal para webs blancas) o theme="dark"
- Idioma: lang="es" | "en"
- Semanas visibles (por defecto automático según el ancho): weeks="52"\n`
								: mfeName === "strava"
									? `\nAtributos opcionales:
- Período (por defecto year): <mfe-widget name="strava" period="month"></mfe-widget> (week | month | year)
- Deporte (por defecto all): <mfe-widget name="strava" sport="run"></mfe-widget> (all | run | ride | walk | swim)
- Tema claro/oscuro: theme="light" o theme="dark".\n`
									: mfeName === "clevergy-game"
										? `\nAtributo opcional:
- Lanzar un mundo concreto directamente (1, 6, 7, 8 o 9) y filtrar su ranking: <mfe-widget name="clevergy-game" world="7"></mfe-widget>
En desktop abre un modal panorámico para jugar con teclado y en móvil se abre a pantalla completa en modo Game Boy.\n`
										: mfeName === "clevergy-carnets"
											? `\nAtributo opcional:
- Mostrar el carnet de un compañero concreto: <mfe-widget name="clevergy-carnets" person="alejandro-r"></mfe-widget>
Al pulsar el carnet gira 180° en 3D entre anverso y reverso, y con el botón ⤢ se abre en grande.\n`
											: mfeName === "profile"
												? `\nAtributos opcionales:
- Idioma: <mfe-widget name="profile" lang="es"></mfe-widget> (es | en)
- Tema claro/oscuro: theme="light" o theme="dark".\n`
												: mfeName === "ask"
													? `\nAtributos opcionales:
- Idioma: <mfe-widget name="ask" lang="es"></mfe-widget> (es | en)
- Modo de layout: layout="card" (bento 4:5), layout="compact" (barra adaptable con --mfe-aspect:auto), o layout="full" (ocupa el 100% del contenedor)
- Escala visual: size="sm" | "md" | "lg" (escala tipografía, padding, input y tarjetas embebidas)
- Altura máxima en modo compact: max-height="580px" (o "70vh" / "none")
- Ancho de microfrontends embebidos en las respuestas: embed-width="310px"
- Pregunta inicial automática: question="¿Qué construiste en Clevergy?"
- Tema claro/oscuro: theme="light" o theme="dark".
Responde en streaming (SSE) con Workers AI + datos en vivo de tus otros microfrontends.\n`
													: mfeName === "recetaspati-ask"
														? `\nAtributos opcionales (ideal arriba en recetaspati.com):
- Modo barra desplegable en la web de Pati: <mfe-widget name="recetaspati-ask" layout="compact" theme="light" style="--mfe-aspect:auto;--mfe-surface:#ffffff;--mfe-surface-subtle:#FAF7F2;--mfe-fg:#1C1917;--mfe-fg-muted:#78716C;--mfe-border:#E7DFD3"></mfe-widget>
- Idioma: lang="es" | "en"
- Color de acento: accent="#E85D2F"
- Pregunta inicial: question="Oye, no sé qué cenar hoy"
Conectado en vivo a la BD D1 de recetaspati.com: devuelve 3 cards reales clicables que abren cada receta.\n`
														: mfeName === "alps2alps-ask"
															? `\nAtributos opcionales:
- Ciudad de salida por defecto: <mfe-widget name="alps2alps-ask" origin="Madrid"></mfe-widget>
- Idioma: lang="es" | "en"
- Tema claro/oscuro: theme="light" o theme="dark"
- Consulta inicial automática: prompt="5 amigos desde Madrid, 4 días en marzo, buen après-ski"
Conectado en vivo a las APIs públicas de Alps2Alps (transfers y alquiler de esquís) + nieve real (Global Ski Forecast / Open-Meteo).\n`
															: "";

	return `Integra en mi web el microfrontend "${mfeName}" (${title}).

Es un Web Component con Shadow DOM: no usa iframes, trae sus propios estilos encapsulados y no choca con el CSS de la web.

1) Carga el script UNA sola vez en la página (en el <head> o al final del <body>):
<script type="module" src="${EMBED_URL}"></script>

2) Coloca el componente donde quieras que aparezca:
<mfe-widget name="${mfeName}"${attrs}></mfe-widget>
${extraParams}
Tamaño y estilo:
- Ocupa el 100% del ancho de su contenedor con proporción 4:5 por defecto. Limita el ancho con CSS, por ejemplo: style="max-width:380px".
- Si el contenedor ya tiene una altura fija (por ejemplo una celda de una rejilla), pon en el elemento: style="height:100%" y se ajustará a ella.
- Variables CSS opcionales en el elemento: --mfe-radius (por defecto 20px) y --mfe-aspect (por defecto 4 / 5).

Según el framework:
- HTML, WordPress o Astro: pega los dos fragmentos tal cual.
- React o Next.js: carga el script con useEffect (o con <Script type="module" strategy="afterInteractive"> de next/script) y renderiza <mfe-widget name="${mfeName}"${attrs} />. En Next.js hazlo en un componente con "use client".

No hace falta API key, CORS ni ninguna configuración en el servidor.`;
}

type CopyTarget = "html" | "ai" | null;

export interface EmbedCodeCardProps {
	paramsByMfe: Record<string, MfeParams>;
	onChangeParams: (mfeName: string, nextParams: MfeParams) => void;
	theme?: "dark" | "light";
	lang?: "es" | "en";
}

export function EmbedCodeCard({
	paramsByMfe,
	onChangeParams,
	theme = "dark",
	lang = "es",
}: EmbedCodeCardProps) {
	const isLight = theme === "light";
	const isEn = lang === "en";
	const [selected, setSelected] = useState(MICROFRONTENDS[0].mfeName);
	const [searchText, setSearchText] = useState("");
	const [copied, setCopied] = useState<CopyTarget>(null);
	const [previewWidth, setPreviewWidth] = useState<string>("560px");

	const active =
		MICROFRONTENDS.find((m) => m.mfeName === selected) ?? MICROFRONTENDS[0];
	const currentParams = paramsByMfe[active.mfeName] ?? {};
	const presets =
		active.mfeName === "recetaspati"
			? RECETAS_PRESETS
			: active.mfeName === "wally"
				? WALLY_PRESETS
				: active.mfeName === "clevergy-cards"
					? CARDS_PRESETS
					: active.mfeName === "alejandro-3d"
						? MODEL_3D_PRESETS
						: active.mfeName === "clevergy-game"
							? GAME_PRESETS
							: active.mfeName === "analytics"
								? ANALYTICS_PRESETS
								: active.mfeName === "shrek"
									? SHREK_PRESETS
									: active.mfeName === "github-activity"
										? GITHUB_PRESETS
										: active.mfeName === "strava"
											? STRAVA_PRESETS
											: active.mfeName === "clevergy-carnets"
												? CARNETS_PRESETS
												: active.mfeName === "profile"
													? PROFILE_PRESETS
													: active.mfeName === "ask"
														? ASK_PRESETS
														: active.mfeName === "recetaspati-ask"
															? PATI_ASK_PRESETS
															: active.mfeName === "alps2alps-ask"
																? ALPS2ALPS_PRESETS
																: active.mfeName === "site-preview"
																	? SITE_PREVIEW_PRESETS
																	: PERRETEX_PRESETS;

	const snippet = buildHtmlSnippet(
		active.mfeName,
		currentParams,
		active.mfeName === "site-preview" ? previewWidth : undefined,
	);
	const aiPrompt = buildAiPrompt(active.mfeName, active.title, currentParams);

	function isPresetActive(preset: PresetOption): boolean {
		return JSON.stringify(preset.params) === JSON.stringify(currentParams);
	}

	async function copy(text: string, target: Exclude<CopyTarget, null>) {
		try {
			await navigator.clipboard.writeText(text);
			setCopied(target);
			setTimeout(() => setCopied(null), 1800);
		} catch {
			// clipboard unavailable
		}
	}

	function handleSearchSubmit(e: React.FormEvent) {
		e.preventDefault();
		const q = searchText.trim();
		if (active.mfeName === "recetaspati") {
			onChangeParams("recetaspati", q ? { query: q } : {});
		} else if (active.mfeName === "perretex") {
			onChangeParams("perretex", q ? { breed: q } : {});
		}
	}

	return (
		<GalleryCard className="p-5">
			<div className="space-y-2.5">
				<span
					className={`block text-xs font-medium ${
						isLight ? "text-zinc-500" : "text-white/55"
					}`}
				>
					{isEn ? "Try & Embed" : "Probar & Embed"}
				</span>
				<div
					className={`flex flex-wrap items-center gap-1 rounded-[14px] p-1 ${
						isLight ? "bg-zinc-100" : "bg-black/60"
					}`}
				>
					{MICROFRONTENDS.filter(
						(mfe, idx, arr) => arr.findIndex((x) => x.mfeName === mfe.mfeName) === idx,
					).map((mfe) => (
						<button
							key={mfe.mfeName}
							type="button"
							onClick={() => {
								setSelected(mfe.mfeName);
								setSearchText("");
							}}
							className={`cursor-pointer rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors ${
								selected === mfe.mfeName
									? isLight
										? "bg-zinc-900 text-white"
										: "bg-white text-black"
									: isLight
										? "text-zinc-600 hover:text-zinc-950"
										: "text-white/60 hover:text-white"
							}`}
						>
							{mfe.mfeName === "site-preview" ? "Site Preview" : mfe.title}
						</button>
					))}
				</div>
			</div>

			{/* Selectores separados para Site Preview (Web + Vista + Tamaño) */}
			{active.mfeName === "site-preview" ? (
				<div className="mt-3.5 space-y-2.5">
					<div className="flex flex-wrap items-center gap-1.5">
						<span className={`text-[10px] font-mono uppercase font-bold mr-1 ${isLight ? "text-zinc-400" : "text-white/45"}`}>
							Web:
						</span>
						{SITE_PREVIEW_SITES.map((s) => {
							const currentUrl = currentParams.url || "https://recetaspati.com";
							const isSelected = currentUrl === s.url;
							return (
								<button
									key={s.id}
									type="button"
									onClick={() =>
										onChangeParams("site-preview", {
											url: s.url,
											device: currentParams.device || "both",
										})
									}
									className={`cursor-pointer rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors ${
										isSelected
											? isLight
												? "bg-zinc-900 text-white"
												: "bg-white text-black"
											: isLight
												? "bg-zinc-100 text-zinc-700 hover:bg-zinc-200"
												: "bg-white/10 text-white/75 hover:bg-white/20"
									}`}
								>
									{s.label}
								</button>
							);
						})}
					</div>

					<div className="flex flex-wrap items-center gap-1.5">
						<span className={`text-[10px] font-mono uppercase font-bold mr-1 ${isLight ? "text-zinc-400" : "text-white/45"}`}>
							Vista:
						</span>
						{SITE_PREVIEW_DEVICES.map((d) => {
							const currentDevice = currentParams.device || "both";
							const isSelected = currentDevice === d.id;
							return (
								<button
									key={d.id}
									type="button"
									onClick={() => {
										if (d.id === "mobile" && previewWidth === "560px") {
											setPreviewWidth("260px");
										} else if (d.id !== "mobile" && previewWidth === "260px") {
											setPreviewWidth("560px");
										}
										onChangeParams("site-preview", {
											url: currentParams.url || "https://recetaspati.com",
											device: d.id,
										});
									}}
									className={`cursor-pointer rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors ${
										isSelected
											? isLight
												? "bg-zinc-900 text-white"
												: "bg-white text-black"
											: isLight
												? "bg-zinc-100 text-zinc-700 hover:bg-zinc-200"
												: "bg-white/10 text-white/75 hover:bg-white/20"
									}`}
								>
									{d.label}
								</button>
							);
						})}
					</div>

					<div className="flex flex-wrap items-center gap-1.5">
						<span className={`text-[10px] font-mono uppercase font-bold mr-1 ${isLight ? "text-zinc-400" : "text-white/45"}`}>
							Tamaño:
						</span>
						{SITE_PREVIEW_SIZES.map((sz) => {
							const isSelected = previewWidth === sz.width;
							return (
								<button
									key={sz.id}
									type="button"
									onClick={() => setPreviewWidth(sz.width)}
									className={`cursor-pointer rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors ${
										isSelected
											? isLight
												? "bg-zinc-900 text-white"
												: "bg-white text-black"
											: isLight
												? "bg-zinc-100 text-zinc-700 hover:bg-zinc-200"
												: "bg-white/10 text-white/75 hover:bg-white/20"
									}`}
								>
									{sz.label}
								</button>
							);
						})}
					</div>
				</div>
			) : (
				/* Visual preset pills (live-updates the MFE card on screen) */
				<div className="mt-3.5 flex flex-wrap gap-1.5">
					{presets.map((preset) => {
						const activePreset = isPresetActive(preset);
						return (
							<button
								key={preset.id}
								type="button"
								onClick={() => {
									setSearchText("");
									onChangeParams(active.mfeName, preset.params);
								}}
								className={`cursor-pointer rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors ${
									activePreset
										? isLight
											? "bg-zinc-900 text-white"
											: "bg-white text-black"
										: isLight
											? "bg-zinc-100 text-zinc-700 hover:bg-zinc-200 hover:text-zinc-950"
											: "bg-white/10 text-white/75 hover:bg-white/20 hover:text-white"
								}`}
							>
								{preset.label}
							</button>
						);
					})}
				</div>
			)}

			{/* Quick live filter input (only for Perretex & Recetas Pati) */}
			{(active.mfeName === "recetaspati" || active.mfeName === "perretex") && (
				<form onSubmit={handleSearchSubmit} className="mt-2.5 flex items-center gap-1.5">
					<div className="relative flex-1">
						<Search
							className={`pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 ${
								isLight ? "text-zinc-400" : "text-white/40"
							}`}
						/>
						<input
							type="text"
							value={searchText}
							onChange={(e) => setSearchText(e.target.value)}
							placeholder={
								active.mfeName === "recetaspati"
									? isEn
										? "Search ingredient (e.g. boniato)..."
										: "Buscar ingrediente (ej. boniato)..."
									: isEn
										? "Filter breed (e.g. shiba, bulldog)..."
										: "Filtrar raza (ej. shiba, bulldog)..."
							}
							className={`h-8 w-full rounded-full pr-3 pl-8 text-xs focus:outline-none focus:ring-1 ${
								isLight
									? "bg-zinc-100 text-zinc-900 placeholder:text-zinc-400 focus:ring-zinc-300"
									: "bg-black/70 text-white placeholder:text-white/35 focus:ring-white/30"
							}`}
						/>
					</div>
					<button
						type="submit"
						className={`h-8 shrink-0 cursor-pointer rounded-full px-3 text-[11px] font-medium transition ${
							isLight
								? "bg-zinc-100 text-zinc-800 hover:bg-zinc-200"
								: "bg-white/10 text-white hover:bg-white/20"
						}`}
					>
						{isEn ? "Try" : "Probar"}
					</button>
				</form>
			)}

			<pre
				className={`mt-3.5 whitespace-pre-wrap break-all rounded-[10px] p-3 text-[11px] leading-relaxed ${
					isLight
						? "bg-zinc-100 text-zinc-800"
						: "bg-black/70 text-white/80"
				}`}
			>
				<code>{snippet}</code>
			</pre>

			<div className="mt-3.5 grid grid-cols-2 gap-2">
				<button
					type="button"
					onClick={() => void copy(snippet, "html")}
					className={`inline-flex h-8 cursor-pointer items-center justify-center gap-1.5 rounded-full text-xs font-medium transition-colors ${
						isLight
							? "bg-zinc-100 text-zinc-900 hover:bg-zinc-200"
							: "bg-white/10 text-white hover:bg-white/20"
					}`}
				>
					{copied === "html" ? (
						<Check className="h-3.5 w-3.5 text-emerald-500" />
					) : (
						<Copy
							className={`h-3.5 w-3.5 ${
								isLight ? "text-zinc-500" : "text-white/70"
							}`}
						/>
					)}
					{copied === "html"
						? isEn
							? "Copied"
							: "Copiado"
						: isEn
							? "Copy HTML"
							: "Copiar HTML"}
				</button>
				<button
					type="button"
					onClick={() => void copy(aiPrompt, "ai")}
					className={`inline-flex h-8 cursor-pointer items-center justify-center gap-1.5 rounded-full text-xs font-medium transition-opacity hover:opacity-90 ${
						isLight ? "bg-zinc-900 text-white" : "bg-white text-black"
					}`}
				>
					{copied === "ai" ? (
						<Check className="h-3.5 w-3.5 text-emerald-500" />
					) : (
						<Sparkle className="h-3.5 w-3.5" />
					)}
					{copied === "ai"
						? isEn
							? "Copied"
							: "Copiado"
						: isEn
							? "AI Prompt"
							: "Prompt IA"}
				</button>
			</div>
		</GalleryCard>
	);
}
