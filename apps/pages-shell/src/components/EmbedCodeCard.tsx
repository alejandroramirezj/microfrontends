import { Check, Copy } from "lucide-react";
import { useState } from "react";
import { GalleryCard } from "@/components/ui/bento-card";
import { ROUTER_BASE_URL } from "@/registry/microfrontends";

const HTML_SNIPPET = `<script type="module" src="${ROUTER_BASE_URL}/embed.js"></script>\n<mfe-widget name="perretex"></mfe-widget>`;

export function EmbedCodeCard() {
	const [copied, setCopied] = useState(false);

	async function handleCopy() {
		try {
			await navigator.clipboard.writeText(HTML_SNIPPET);
			setCopied(true);
			setTimeout(() => setCopied(false), 1800);
		} catch {
			// clipboard unavailable
		}
	}

	return (
		<GalleryCard className="p-5">
			<div className="flex items-center justify-between gap-2">
				<span className="text-xs font-medium text-white/55">Embed</span>
				<button
					type="button"
					onClick={() => void handleCopy()}
					className="inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-full bg-white/10 px-2.5 text-[11px] font-medium text-white transition-colors hover:bg-white/20"
				>
					{copied ? (
						<>
							<Check className="h-3 w-3 text-emerald-400" />
							Copiado
						</>
					) : (
						<>
							<Copy className="h-3 w-3 text-white/70" />
							Copiar
						</>
					)}
				</button>
			</div>

			<p className="mt-2.5 text-sm leading-5 text-white/60">
				Incrusta cualquier microfrontend en otra web sin iframes usando Shadow
				DOM.
			</p>

			<pre className="mt-3.5 whitespace-pre-wrap break-all rounded-[10px] bg-black/70 p-3 text-[11px] leading-relaxed text-white/80">
				<code>{HTML_SNIPPET}</code>
			</pre>
		</GalleryCard>
	);
}
