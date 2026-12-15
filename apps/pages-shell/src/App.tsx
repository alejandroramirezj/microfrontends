import { MfeWidget } from "@microfrontends/embed/react";
import { ArrowUpRight } from "lucide-react";
import { EmbedCodeCard } from "@/components/EmbedCodeCard";
import { GalleryCard } from "@/components/ui/bento-card";
import {
	MICROFRONTENDS,
	REPO_URL,
	ROUTER_BASE_URL,
} from "@/registry/microfrontends";

export function App() {
	// Distribute extra future microfrontends evenly across columns 1, 2, 3
	const extraMfes = MICROFRONTENDS.slice(1);
	const primaryMfe = MICROFRONTENDS[0];

	return (
		<main className="min-h-screen w-full bg-black p-5 text-white">
			{/* Full-bleed 4-column masonry with uniform 20px gutters (dannpetty.com rhythm) */}
			<div className="grid grid-cols-1 items-start gap-5 sm:grid-cols-2 lg:grid-cols-4">
				{/* Column 0: Identity + Links */}
				<div className="flex flex-col gap-5">
					<GalleryCard className="p-5">
						<h1 className="text-xl font-semibold tracking-[-0.3px] text-white">
							Microfrontends
						</h1>
						<p className="mt-3 text-sm leading-5 text-white/60">
							Colección de microfrontends independientes desplegados en{" "}
							<a
								href="https://developers.cloudflare.com/workers/framework-guides/web-apps/microfrontends/"
								target="_blank"
								rel="noopener noreferrer"
								className="text-white underline decoration-white/30 underline-offset-2 transition-colors hover:decoration-white"
							>
								Cloudflare Workers
							</a>{" "}
							y ensamblados aquí mediante Shadow DOM y módulos ES nativos.
						</p>
						<p className="mt-3 text-sm leading-5 text-white/60">
							Cada pieza vive en su propio Worker con despliegue autónomo y se
							puede incrustar en cualquier web con una sola etiqueta HTML.
						</p>

						<div className="mt-5 flex flex-wrap items-center gap-2">
							<a
								href={REPO_URL}
								target="_blank"
								rel="noopener noreferrer"
								className="inline-flex h-8 items-center gap-1 rounded-full bg-white px-3.5 text-xs font-medium text-black transition-opacity hover:opacity-90"
							>
								GitHub
								<ArrowUpRight className="h-3.5 w-3.5" />
							</a>
							<a
								href={`${ROUTER_BASE_URL}/embed.js`}
								target="_blank"
								rel="noopener noreferrer"
								className="inline-flex h-8 items-center gap-1 rounded-full bg-white/10 px-3.5 text-xs font-medium text-white transition-colors hover:bg-white/20"
							>
								embed.js
							</a>
						</div>
					</GalleryCard>

					<GalleryCard className="p-5">
						<div className="flex items-center justify-between text-xs text-white/55">
							<span>Runtime</span>
							<span className="text-[11px]">Edge</span>
						</div>
						<p className="mt-2 text-sm font-medium text-white">
							Cloudflare Workers + Pages
						</p>
						<p className="mt-0.5 text-xs text-white/55">
							Service Bindings · Shadow DOM
						</p>
					</GalleryCard>
				</div>

				{/* Column 1: Primary live Microfrontend (Perretex) */}
				<div className="flex flex-col gap-5">
					{primaryMfe && (
						<GalleryCard className={primaryMfe.aspectClass}>
							<div className="absolute inset-0">
								<MfeWidget
									name={primaryMfe.mfeName}
									baseUrl={ROUTER_BASE_URL}
								/>
							</div>
						</GalleryCard>
					)}
					{extraMfes
						.filter((_, i) => i % 3 === 0)
						.map((item) => (
							<GalleryCard key={item.id} className={item.aspectClass}>
								<div className="absolute inset-0">
									<MfeWidget name={item.mfeName} baseUrl={ROUTER_BASE_URL} />
								</div>
							</GalleryCard>
						))}
				</div>

				{/* Column 2: Embed snippet + active index */}
				<div className="flex flex-col gap-5">
					<EmbedCodeCard />

					<GalleryCard className="p-5">
						<div className="flex items-center justify-between">
							<span className="text-xs font-medium text-white/55">
								Activos
							</span>
							<span className="text-[11px] text-white/55">
								{MICROFRONTENDS.length}/{MICROFRONTENDS.length}
							</span>
						</div>

						<ul className="mt-3 divide-y divide-white/10">
							{MICROFRONTENDS.map((mfe) => (
								<li
									key={mfe.id}
									className="flex items-center justify-between py-2.5 first:pt-0 last:pb-0"
								>
									<div className="min-w-0">
										<p className="truncate text-sm font-medium text-white">
											{mfe.title}
										</p>
										<p className="truncate text-[11px] text-white/55">
											{mfe.name} · {mfe.route}
										</p>
									</div>
									<a
										href={mfe.standaloneUrl}
										target="_blank"
										rel="noopener noreferrer"
										className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/10 text-white/80 transition-colors hover:bg-white/20 hover:text-white"
										title={`Abrir ${mfe.title}`}
									>
										<ArrowUpRight className="h-3.5 w-3.5" />
									</a>
								</li>
							))}
						</ul>
					</GalleryCard>

					{extraMfes
						.filter((_, i) => i % 3 === 1)
						.map((item) => (
							<GalleryCard key={item.id} className={item.aspectClass}>
								<div className="absolute inset-0">
									<MfeWidget name={item.mfeName} baseUrl={ROUTER_BASE_URL} />
								</div>
							</GalleryCard>
						))}
				</div>

				{/* Column 3: Quick guide to add more MFEs */}
				<div className="flex flex-col gap-5">
					<GalleryCard className="p-5">
						<div className="flex items-center justify-between text-xs text-white/55">
							<span>Añadir MFE</span>
							<span className="text-[11px]">3 pasos</span>
						</div>
						<ol className="mt-3 space-y-2.5 text-sm leading-5 text-white/60">
							<li>
								<span className="font-medium text-white">1.</span> Crea el
								Worker en <code className="text-xs text-white/85">apps/</code>{" "}
								exportando <code className="text-xs text-white/85">widget.js</code>.
							</li>
							<li>
								<span className="font-medium text-white">2.</span> Añade su
								Service Binding en{" "}
								<code className="text-xs text-white/85">
									router/wrangler.jsonc
								</code>
								.
							</li>
							<li>
								<span className="font-medium text-white">3.</span> Regístralo en{" "}
								<code className="text-xs text-white/85">
									registry/microfrontends.ts
								</code>
								.
							</li>
						</ol>
					</GalleryCard>

					{extraMfes
						.filter((_, i) => i % 3 === 2)
						.map((item) => (
							<GalleryCard key={item.id} className={item.aspectClass}>
								<div className="absolute inset-0">
									<MfeWidget name={item.mfeName} baseUrl={ROUTER_BASE_URL} />
								</div>
							</GalleryCard>
						))}
				</div>
			</div>
		</main>
	);
}
