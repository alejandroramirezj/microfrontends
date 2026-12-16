import { MfeWidget } from "@microfrontends/embed/react";
import { Moon, Sun } from "lucide-react";
import { useEffect, useState } from "react";
import { EmbedCodeCard, type MfeParams } from "@/components/EmbedCodeCard";
import { GalleryCard } from "@/components/ui/bento-card";
import { MICROFRONTENDS, ROUTER_BASE_URL } from "@/registry/microfrontends";

const THEME_STORAGE_KEY = "mfe_hub_theme";
const THEME_AWARE_MFES = new Set(["analytics", "github-activity"]);

export function App() {
	const [paramsByMfe, setParamsByMfe] = useState<Record<string, MfeParams>>({});
	const [theme, setTheme] = useState<"dark" | "light">(() => {
		try {
			return window.localStorage.getItem(THEME_STORAGE_KEY) === "light"
				? "light"
				: "dark";
		} catch {
			return "dark";
		}
	});

	useEffect(() => {
		document.documentElement.classList.toggle("light", theme === "light");
		try {
			window.localStorage.setItem(THEME_STORAGE_KEY, theme);
		} catch {
			// ignore storage errors
		}
	}, [theme]);

	const isLight = theme === "light";

	function handleChangeParams(mfeName: string, nextParams: MfeParams) {
		setParamsByMfe((prev) => ({
			...prev,
			[mfeName]: nextParams,
		}));
	}

	function resolveParams(mfeName: string): MfeParams | undefined {
		const userParams = paramsByMfe[mfeName];
		if (!THEME_AWARE_MFES.has(mfeName)) return userParams;
		if (userParams?.theme) return userParams;
		return { ...(userParams ?? {}), theme };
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
		<main className="min-h-screen w-full bg-[var(--hub-bg)] p-5 text-[var(--hub-fg)] transition-colors duration-200">
			<div className="grid grid-cols-1 items-start gap-5 sm:grid-cols-2 lg:grid-cols-4">
				{/* Column 0: Identity + MFEs */}
				<div className="flex flex-col gap-5">
					<GalleryCard className="p-5">
						<div className="flex items-center justify-between gap-3">
							<div className="flex min-w-0 items-center gap-3">
								<img
									src="https://media.alerami.com/microfrontends/logo.svg"
									alt="Logo de Microfrontends"
									width={34}
									height={34}
									className="h-[34px] w-[34px] shrink-0 rounded-[9px]"
								/>
								<h1 className="truncate text-xl font-semibold tracking-[-0.3px]">
									Microfrontends
								</h1>
							</div>

							<button
								type="button"
								onClick={() => setTheme(isLight ? "dark" : "light")}
								aria-label={
									isLight ? "Cambiar a modo oscuro" : "Cambiar a modo claro"
								}
								title={isLight ? "Modo oscuro" : "Modo claro"}
								className={`inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full transition-colors ${
									isLight
										? "bg-zinc-100 text-zinc-700 hover:bg-zinc-200 hover:text-zinc-950"
										: "bg-white/10 text-white/75 hover:bg-white/20 hover:text-white"
								}`}
							>
								{isLight ? (
									<Moon className="h-4 w-4" />
								) : (
									<Sun className="h-4 w-4" />
								)}
							</button>
						</div>
						<p
							className={`mt-3 text-sm leading-5 ${
								isLight ? "text-zinc-500" : "text-white/60"
							}`}
						>
							Microfrontends interactivos de mis proyectos más divertidos.
						</p>
					</GalleryCard>

					{col0.map((item) => (
						<GalleryCard key={item.id} className={item.aspectClass}>
							<div className="absolute inset-0">
								<MfeWidget
									name={item.mfeName}
									baseUrl={ROUTER_BASE_URL}
									params={resolveParams(item.mfeName)}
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
									params={resolveParams(item.mfeName)}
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
									params={resolveParams(item.mfeName)}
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
						theme={theme}
					/>
					{col3.map((item) => (
						<GalleryCard key={item.id} className={item.aspectClass}>
							<div className="absolute inset-0">
								<MfeWidget
									name={item.mfeName}
									baseUrl={ROUTER_BASE_URL}
									params={resolveParams(item.mfeName)}
								/>
							</div>
						</GalleryCard>
					))}
				</div>
			</div>
		</main>
	);
}
