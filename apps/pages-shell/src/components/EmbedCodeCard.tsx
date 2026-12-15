import { Check, Copy, Sparkle } from "lucide-react";
import { useState } from "react";
import { GalleryCard } from "@/components/ui/bento-card";
import { ROUTER_BASE_URL } from "@/registry/microfrontends";

const EMBED_URL = `${ROUTER_BASE_URL}/embed.js`;

const HTML_SNIPPET = `<script type="module" src="${EMBED_URL}"></script>
<mfe-widget name="perretex" style="max-width:380px"></mfe-widget>`;

const AI_PROMPT = `Integra en mi web el microfrontend "perretex" (tarjeta con un perro aleatorio de Perretex y un botón para cambiarlo).

Es un Web Component con Shadow DOM: no usa iframes, trae sus propios estilos encapsulados y no choca con el CSS de la web.

1) Carga el script UNA sola vez en la página (en el <head> o al final del <body>):
<script type="module" src="${EMBED_URL}"></script>

2) Coloca el componente donde quieras que aparezca:
<mfe-widget name="perretex"></mfe-widget>

Tamaño y estilo:
- Ocupa el 100% del ancho de su contenedor con proporción 4:5 por defecto. Limita el ancho con CSS, por ejemplo: style="max-width:380px".
- Si el contenedor ya tiene una altura fija (por ejemplo una celda de una rejilla), pon en el elemento: style="height:100%" y se ajustará a ella.
- Variables CSS opcionales en el elemento: --mfe-radius (por defecto 20px) y --mfe-aspect (por defecto 4 / 5).

Según el framework:
- HTML, WordPress o Astro: pega los dos fragmentos tal cual.
- React o Next.js: carga el script con useEffect (o con <Script type="module" strategy="afterInteractive"> de next/script) y renderiza <mfe-widget name="perretex" />. En Next.js hazlo en un componente con "use client".
- TypeScript con JSX: declara el elemento para evitar errores de tipos:
  declare global { namespace JSX { interface IntrinsicElements { "mfe-widget": React.DetailedHTMLProps<React.HTMLAttributes<HTMLElement>, HTMLElement> & { name?: string } } } }

No hace falta API key, CORS ni ninguna configuración en el servidor.`;

type CopyTarget = "html" | "ai" | null;

export function EmbedCodeCard() {
	const [copied, setCopied] = useState<CopyTarget>(null);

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
			<span className="text-xs font-medium text-white/55">Embed</span>

			<p className="mt-2.5 text-sm leading-5 text-white/60">
				Pega estas dos líneas en cualquier web. Sin iframes ni configuración.
			</p>

			<pre className="mt-3.5 whitespace-pre-wrap break-all rounded-[10px] bg-black/70 p-3 text-[11px] leading-relaxed text-white/80">
				<code>{HTML_SNIPPET}</code>
			</pre>

			<div className="mt-3.5 grid grid-cols-2 gap-2">
				<button
					type="button"
					onClick={() => void copy(HTML_SNIPPET, "html")}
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
					onClick={() => void copy(AI_PROMPT, "ai")}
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
