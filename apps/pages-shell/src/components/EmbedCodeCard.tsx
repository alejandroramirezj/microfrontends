import { Check, Copy, Sparkle } from "lucide-react";
import { useState } from "react";
import { GalleryCard } from "@/components/ui/bento-card";
import { MICROFRONTENDS, ROUTER_BASE_URL } from "@/registry/microfrontends";

const EMBED_URL = `${ROUTER_BASE_URL}/embed.js`;

function buildHtmlSnippet(mfeName: string): string {
	return `<script type="module" src="${EMBED_URL}"></script>
<mfe-widget name="${mfeName}" style="max-width:380px"></mfe-widget>`;
}

function buildAiPrompt(mfeName: string, title: string): string {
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
				: "";

	return `Integra en mi web el microfrontend "${mfeName}" (${title}).

Es un Web Component con Shadow DOM: no usa iframes, trae sus propios estilos encapsulados y no choca con el CSS de la web.

1) Carga el script UNA sola vez en la página (en el <head> o al final del <body>):
<script type="module" src="${EMBED_URL}"></script>

2) Coloca el componente donde quieras que aparezca:
<mfe-widget name="${mfeName}"></mfe-widget>
${extraParams}
Tamaño y estilo:
- Ocupa el 100% del ancho de su contenedor con proporción 4:5 por defecto. Limita el ancho con CSS, por ejemplo: style="max-width:380px".
- Si el contenedor ya tiene una altura fija (por ejemplo una celda de una rejilla), pon en el elemento: style="height:100%" y se ajustará a ella.
- Variables CSS opcionales en el elemento: --mfe-radius (por defecto 20px) y --mfe-aspect (por defecto 4 / 5).

Según el framework:
- HTML, WordPress o Astro: pega los dos fragmentos tal cual.
- React o Next.js: carga el script con useEffect (o con <Script type="module" strategy="afterInteractive"> de next/script) y renderiza <mfe-widget name="${mfeName}" />. En Next.js hazlo en un componente con "use client".
- TypeScript con JSX: declara el elemento para evitar errores de tipos:
  declare global { namespace JSX { interface IntrinsicElements { "mfe-widget": React.DetailedHTMLProps<React.HTMLAttributes<HTMLElement>, HTMLElement> & { name?: string; slug?: string; slugs?: string; query?: string; category?: string } } } }

No hace falta API key, CORS ni ninguna configuración en el servidor.`;
}

type CopyTarget = "html" | "ai" | null;

export function EmbedCodeCard() {
	const [selected, setSelected] = useState(MICROFRONTENDS[0].mfeName);
	const [copied, setCopied] = useState<CopyTarget>(null);

	const active =
		MICROFRONTENDS.find((m) => m.mfeName === selected) ?? MICROFRONTENDS[0];
	const snippet = buildHtmlSnippet(active.mfeName);
	const aiPrompt = buildAiPrompt(active.mfeName, active.title);

	async function copy(text: string, target: Exclude<CopyTarget, null>) {
		try {
			await navigator.clipboard.writeText(text);
			setCopied(target);
			setTimeout(() => setCopied(null), 1800);
		} catch {
			// clipboard unavailable
		}
	}

	return (
		<GalleryCard className="p-5">
			<div className="flex items-center justify-between gap-2">
				<span className="text-xs font-medium text-white/55">Embed</span>
				<div className="flex items-center gap-1 rounded-full bg-black/60 p-0.5">
					{MICROFRONTENDS.map((mfe) => (
						<button
							key={mfe.id}
							type="button"
							onClick={() => setSelected(mfe.mfeName)}
							className={`cursor-pointer rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors ${
								selected === mfe.mfeName
									? "bg-white text-black"
									: "text-white/60 hover:text-white"
							}`}
						>
							{mfe.title}
						</button>
					))}
				</div>
			</div>

			<p className="mt-2.5 text-sm leading-5 text-white/60">
				Pega estas dos líneas en cualquier web. Sin iframes ni configuración.
			</p>

			<pre className="mt-3.5 whitespace-pre-wrap break-all rounded-[10px] bg-black/70 p-3 text-[11px] leading-relaxed text-white/80">
				<code>{snippet}</code>
			</pre>

			<div className="mt-3.5 grid grid-cols-2 gap-2">
				<button
					type="button"
					onClick={() => void copy(snippet, "html")}
					className="inline-flex h-8 cursor-pointer items-center justify-center gap-1.5 rounded-full bg-white/10 text-xs font-medium text-white transition-colors hover:bg-white/20"
				>
					{copied === "html" ? (
						<Check className="h-3.5 w-3.5 text-emerald-400" />
					) : (
						<Copy className="h-3.5 w-3.5 text-white/70" />
					)}
					{copied === "html" ? "Copiado" : "Copiar HTML"}
				</button>
				<button
					type="button"
					onClick={() => void copy(aiPrompt, "ai")}
					className="inline-flex h-8 cursor-pointer items-center justify-center gap-1.5 rounded-full bg-white text-xs font-medium text-black transition-opacity hover:opacity-90"
				>
					{copied === "ai" ? (
						<Check className="h-3.5 w-3.5 text-emerald-600" />
					) : (
						<Sparkle className="h-3.5 w-3.5" />
					)}
					{copied === "ai" ? "Copiado" : "Prompt IA"}
				</button>
			</div>
		</GalleryCard>
	);
}
