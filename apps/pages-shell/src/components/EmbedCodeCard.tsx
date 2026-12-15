import { Check, Code2, Copy } from "lucide-react";
import { useState } from "react";
import { Badge, BentoCard } from "@/components/ui/bento-card";
import { ROUTER_BASE_URL } from "@/registry/microfrontends";

const HTML_SNIPPET = `<script type="module" src="${ROUTER_BASE_URL}/embed.js"></script>
<mfe-widget name="perretex"></mfe-widget>`;

export function EmbedCodeCard({ className }: { className?: string }) {
	const [copied, setCopied] = useState(false);

	async function handleCopy() {
		try {
			await navigator.clipboard.writeText(HTML_SNIPPET);
			setCopied(true);
			setTimeout(() => setCopied(false), 2000);
		} catch {
			// clipboard unavailable
		}
	}

	return (
		<BentoCard className={`justify-between p-6 ${className ?? ""}`}>
			<div className="space-y-3">
				<div className="flex items-center justify-between gap-2">
					<Badge className="border-orange-200 bg-orange-50 text-orange-700">
						<Code2 className="h-3.5 w-3.5" />
						Cero iframes · Web Component
					</Badge>
					<button
						type="button"
						onClick={() => void handleCopy()}
						className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-neutral-200 bg-neutral-50 px-3 py-1.5 text-xs font-semibold text-neutral-700 transition hover:bg-neutral-900 hover:text-white"
					>
						{copied ? (
							<>
								<Check className="h-3.5 w-3.5 text-emerald-500" />
								Copiado
							</>
						) : (
							<>
								<Copy className="h-3.5 w-3.5" />
								Copiar HTML
							</>
						)}
					</button>
				</div>

				<div>
					<h3 className="text-lg font-bold tracking-tight text-neutral-950">
						Incrústalo en cualquier web en 2 líneas
					</h3>
					<p className="mt-1 text-sm text-neutral-500">
						Usa Shadow DOM + ES Modules desde tu Cloudflare Router Worker con
						lista blanca de orígenes. Sin iframes ni colisiones de CSS.
					</p>
				</div>
			</div>

			<pre className="mt-4 overflow-x-auto rounded-2xl bg-neutral-950 p-4 text-xs leading-relaxed text-neutral-100">
				<code>{HTML_SNIPPET}</code>
			</pre>
		</BentoCard>
	);
}
