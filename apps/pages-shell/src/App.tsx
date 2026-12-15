import { MfeWidget } from "@microfrontends/embed/react";
import { ArrowUpRight } from "lucide-react";
import { useState } from "react";
import { EmbedCodeCard, type MfeParams } from "@/components/EmbedCodeCard";
import { GalleryCard } from "@/components/ui/bento-card";
import {
	MICROFRONTENDS,
	REPO_URL,
	ROUTER_BASE_URL,
} from "@/registry/microfrontends";

export function App() {
	const [firstMfe, secondMfe, ...extraMfes] = MICROFRONTENDS;
	const [paramsByMfe, setParamsByMfe] = useState<Record<string, MfeParams>>({
		perretex: {},
		recetaspati: {},
	});

	function handleChangeParams(mfeName: string, nextParams: MfeParams) {
		setParamsByMfe((prev) => ({
			...prev,
			[mfeName]: nextParams,
		}));
	}

	return (
		<main className="min-h-screen w-full bg-black p-5 text-white">
			{/* Full-bleed 4-column masonry with uniform 20px gutters */}
			<div className="grid grid-cols-1 items-start gap-5 sm:grid-cols-2 lg:grid-cols-4">
				{/* Column 0: Identity + Active index */}
				<div className="flex flex-col gap-5">
					<GalleryCard className="p-5">
						<div className="flex items-center gap-3">
							<img
								src="https://media.alerami.com/microfrontends/logo.svg"
								alt="Logo de Microfrontends"
								width={34}
								height={34}
								className="h-[34px] w-[34px] shrink-0 rounded-[9px]"
							/>
							<h1 className="text-xl font-semibold tracking-[-0.3px] text-white">
								Microfrontends
							</h1>
						</div>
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
							y ensamblados mediante Shadow DOM y módulos ES nativos.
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
						<div className="flex items-center justify-between">
							<span className="text-xs font-medium text-white/55">
								Activos
							</span>
							<span className="text-[11px] text-white/55">
								{MICROFRONTENDS.length}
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
						.filter((_, i) => i % 4 === 3)
						.map((item) => (
							<GalleryCard key={item.id} className={item.aspectClass}>
								<div className="absolute inset-0">
									<MfeWidget
										name={item.mfeName}
										baseUrl={ROUTER_BASE_URL}
										params={paramsByMfe[item.mfeName]}
									/>
								</div>
							</GalleryCard>
						))}
				</div>

				{/* Column 1: Perretex MFE */}
				<div className="flex flex-col gap-5">
					{firstMfe && (
						<GalleryCard className={firstMfe.aspectClass}>
							<div className="absolute inset-0">
								<MfeWidget
									name={firstMfe.mfeName}
									baseUrl={ROUTER_BASE_URL}
									params={paramsByMfe[firstMfe.mfeName]}
								/>
							</div>
						</GalleryCard>
					)}
					{extraMfes
						.filter((_, i) => i % 4 === 0)
						.map((item) => (
							<GalleryCard key={item.id} className={item.aspectClass}>
								<div className="absolute inset-0">
									<MfeWidget
										name={item.mfeName}
										baseUrl={ROUTER_BASE_URL}
										params={paramsByMfe[item.mfeName]}
									/>
								</div>
							</GalleryCard>
						))}
				</div>

				{/* Column 2: Recetas Pati MFE */}
				<div className="flex flex-col gap-5">
					{secondMfe && (
						<GalleryCard className={secondMfe.aspectClass}>
							<div className="absolute inset-0">
								<MfeWidget
									name={secondMfe.mfeName}
									baseUrl={ROUTER_BASE_URL}
									params={paramsByMfe[secondMfe.mfeName]}
								/>
							</div>
						</GalleryCard>
					)}
					{extraMfes
						.filter((_, i) => i % 4 === 1)
						.map((item) => (
							<GalleryCard key={item.id} className={item.aspectClass}>
								<div className="absolute inset-0">
									<MfeWidget
										name={item.mfeName}
										baseUrl={ROUTER_BASE_URL}
										params={paramsByMfe[item.mfeName]}
									/>
								</div>
							</GalleryCard>
						))}
				</div>

				{/* Column 3: Interactive Playground & Embed card */}
				<div className="flex flex-col gap-5">
					<EmbedCodeCard
						paramsByMfe={paramsByMfe}
						onChangeParams={handleChangeParams}
					/>
					{extraMfes
						.filter((_, i) => i % 4 === 2)
						.map((item) => (
							<GalleryCard key={item.id} className={item.aspectClass}>
								<div className="absolute inset-0">
									<MfeWidget
										name={item.mfeName}
										baseUrl={ROUTER_BASE_URL}
										params={paramsByMfe[item.mfeName]}
									/>
								</div>
							</GalleryCard>
						))}
				</div>
			</div>
		</main>
	);
}
