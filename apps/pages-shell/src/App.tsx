import { MfeWidget } from "@microfrontends/embed/react";
import { ArrowUpRight, Layers, Plus, Sparkles } from "lucide-react";
import { EmbedCodeCard } from "@/components/EmbedCodeCard";
import { Badge, BentoCard } from "@/components/ui/bento-card";
import { MICROFRONTENDS, ROUTER_BASE_URL } from "@/registry/microfrontends";

export function App() {
	return (
		<div className="min-h-screen bg-[#f5f4f0] px-4 py-8 text-neutral-950 sm:px-6 lg:px-10 lg:py-12">
			<div className="mx-auto max-w-6xl">
				{/* Dann Petty-inspired clean editorial Bento Grid */}
				<div className="grid auto-rows-[minmax(220px,auto)] grid-cols-1 gap-5 md:grid-cols-12">
					{/* 1. Intro / Brand Tile */}
					<BentoCard className="justify-between p-7 md:col-span-6 lg:col-span-7">
						<div className="flex items-center justify-between gap-3">
							<Badge className="border-neutral-200 bg-neutral-100 text-neutral-800">
								<Sparkles className="h-3.5 w-3.5 text-orange-500" />
								Cloudflare Pages + Workers MFE
							</Badge>
							<span className="text-xs font-semibold text-neutral-400">
								{MICROFRONTENDS.length} activo
								{MICROFRONTENDS.length === 1 ? "" : "s"}
							</span>
						</div>

						<div className="my-6 space-y-3">
							<h1 className="text-3xl font-extrabold tracking-tight text-neutral-950 sm:text-4xl lg:text-[42px] lg:leading-[1.08]">
								Microfrontends vivos,
								<br />
								<span className="text-neutral-400">
									alineados en un mismo lienzo.
								</span>
							</h1>
							<p className="max-w-xl text-sm leading-relaxed text-neutral-600 sm:text-base">
								Cada tarjeta es un <strong>Cloudflare Worker</strong>{" "}
								independiente montado en el DOM real mediante{" "}
								<strong>Web Components + Shadow DOM</strong>. Cero iframes,
								despliegue autónomo por commit y reutilizable en cualquier web.
							</p>
						</div>

						<div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-neutral-500">
							<span className="rounded-full bg-neutral-100 px-3 py-1">
								React + Tailwind + shadcn/ui
							</span>
							<span className="rounded-full bg-neutral-100 px-3 py-1">
								Service Bindings
							</span>
							<span className="rounded-full bg-neutral-100 px-3 py-1">
								Shadow DOM ES Modules
							</span>
						</div>
					</BentoCard>

					{/* 2. Dynamic Microfrontends from Registry */}
					{MICROFRONTENDS.map((item) => (
						<BentoCard
							key={item.id}
							className={`p-0 ${item.spanClass}`}
						>
							<div className="absolute inset-0">
								<MfeWidget name={item.mfeName} baseUrl={ROUTER_BASE_URL} />
							</div>
							<a
								href={item.standaloneUrl}
								target="_blank"
								rel="noopener noreferrer"
								title={`Abrir ${item.title} en pestaña propia`}
								className="absolute right-3 bottom-3 z-20 hidden h-8 w-8 items-center justify-center rounded-full bg-black/50 text-white backdrop-blur-md transition hover:bg-black/80"
							>
								<ArrowUpRight className="h-4 w-4" />
							</a>
						</BentoCard>
					))}

					{/* 3. Embed Snippet Tile */}
					<EmbedCodeCard className="md:col-span-6 lg:col-span-7" />

					{/* 4. Next Microfrontend Slot */}
					<BentoCard className="justify-between border-dashed border-neutral-300 bg-white/60 p-6 md:col-span-6 lg:col-span-4">
						<div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-neutral-900 text-white">
							<Plus className="h-5 w-5" />
						</div>
						<div className="mt-6 space-y-1.5">
							<h3 className="text-lg font-bold tracking-tight text-neutral-950">
								Siguiente Microfrontend
							</h3>
							<p className="text-sm text-neutral-500">
								Crea una carpeta en <code>apps/tu-mfe</code>, añádela al router
								y regístrala en <code>src/registry/microfrontends.ts</code>.
							</p>
						</div>
					</BentoCard>

					{/* 5. Architecture Mini Tile */}
					<BentoCard className="justify-between bg-neutral-950 p-6 text-white md:col-span-6 lg:col-span-8">
						<div className="flex items-center justify-between">
							<span className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-orange-400">
								<Layers className="h-4 w-4" />
								Flujo de publicación
							</span>
							<a
								href={`${ROUTER_BASE_URL}/perretex`}
								target="_blank"
								rel="noopener noreferrer"
								className="inline-flex items-center gap-1 text-xs font-semibold text-neutral-300 transition hover:text-white"
							>
								Ver /perretex standalone
								<ArrowUpRight className="h-3.5 w-3.5" />
							</a>
						</div>

						<div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
							<div className="rounded-2xl border border-white/10 bg-white/5 p-3.5">
								<div className="text-[11px] font-semibold text-neutral-400">
									1. Worker aislado
								</div>
								<div className="mt-1 text-sm font-bold">
									apps/perretex → widget.js
								</div>
							</div>
							<div className="rounded-2xl border border-white/10 bg-white/5 p-3.5">
								<div className="text-[11px] font-semibold text-neutral-400">
									2. Cloudflare Router
								</div>
								<div className="mt-1 text-sm font-bold">
									/embed.js + Service Bindings
								</div>
							</div>
							<div className="rounded-2xl border border-white/10 bg-white/5 p-3.5">
								<div className="text-[11px] font-semibold text-neutral-400">
									3. Cloudflare Pages
								</div>
								<div className="mt-1 text-sm font-bold">
									Bento Grid + cualquier web
								</div>
							</div>
						</div>
					</BentoCard>
				</div>
			</div>
		</div>
	);
}
