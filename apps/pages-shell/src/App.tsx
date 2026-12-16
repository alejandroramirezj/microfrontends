import { MfeWidget } from "@microfrontends/embed/react";
import { useState } from "react";
import { EmbedCodeCard, type MfeParams } from "@/components/EmbedCodeCard";
import { GalleryCard } from "@/components/ui/bento-card";
import { MICROFRONTENDS, ROUTER_BASE_URL } from "@/registry/microfrontends";

export function App() {
	const [paramsByMfe, setParamsByMfe] = useState<Record<string, MfeParams>>({});

	function handleChangeParams(mfeName: string, nextParams: MfeParams) {
		setParamsByMfe((prev) => ({
			...prev,
			[mfeName]: nextParams,
		}));
	}

	// Distribute microfrontends evenly across the 4 masonry columns
	// Col 0 has Intro card at top, Col 3 has Playground/Embed card at top
	const [perretex, recetas, wally, clevergyCards, mosca3d, gameBoy, ...rest] =
		MICROFRONTENDS;

	const col0 = [wally, ...rest.filter((_, i) => i % 4 === 0)].filter(Boolean);
	const col1 = [perretex, mosca3d, ...rest.filter((_, i) => i % 4 === 1)].filter(
		Boolean,
	);
	const col2 = [
		recetas,
		clevergyCards,
		...rest.filter((_, i) => i % 4 === 2),
	].filter(Boolean);
	const col3 = [gameBoy, ...rest.filter((_, i) => i % 4 === 3)].filter(Boolean);

	return (
		<main className="min-h-screen w-full bg-black p-5 text-white">
			<div className="grid grid-cols-1 items-start gap-5 sm:grid-cols-2 lg:grid-cols-4">
				{/* Column 0: Identity + MFEs */}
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
							Microfrontends interactivos de mis proyectos más divertidos.
						</p>
					</GalleryCard>

					{col0.map((item) => (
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

				{/* Column 1 */}
				<div className="flex flex-col gap-5">
					{col1.map((item) => (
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

				{/* Column 2 */}
				<div className="flex flex-col gap-5">
					{col2.map((item) => (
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

				{/* Column 3: Interactive Playground & Embed + overflow MFEs */}
				<div className="flex flex-col gap-5">
					<EmbedCodeCard
						paramsByMfe={paramsByMfe}
						onChangeParams={handleChangeParams}
					/>
					{col3.map((item) => (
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
