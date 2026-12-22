import {
	ArrowUpRight,
	BookOpen,
	Check,
	ChevronLeft,
	ChevronRight,
	RefreshCw,
	X,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

export interface RecipeIngredient {
	name: string;
	quantity?: string;
}

export interface RecipeStep {
	title?: string;
	body: string;
	imagePath?: string;
}

export interface RecipeData {
	id: string;
	slug: string;
	title: string;
	category: string;
	timeLabel: string | null;
	servings: number | null;
	imagePath: string;
	recipeUrl: string;
	ingredients: RecipeIngredient[];
	steps: RecipeStep[];
}

export interface RecetaWidgetProps {
	apiBaseUrl?: string;
	embedded?: boolean;
	className?: string;
	slug?: string;
	slugs?: string;
	query?: string;
	category?: string;
	limit?: string;
	lang?: string;
}

function preloadImage(src: string): Promise<void> {
	return new Promise((resolve) => {
		if (!src) return resolve();
		const img = new Image();
		img.onload = () => resolve();
		img.onerror = () => resolve();
		img.src = src;
	});
}

function resolveBase(apiBaseUrl?: string): string {
	if (apiBaseUrl) {
		return apiBaseUrl.replace(/\/$/, "");
	}
	return window.location.pathname.replace(/\/$/, "");
}

function resolveImageUrl(imagePath: string, apiBaseUrl?: string): string {
	if (!imagePath) return "";
	if (imagePath.startsWith("http")) return imagePath;
	const base = resolveBase(apiBaseUrl);
	return `${base}/${imagePath.replace(/^\/+/, "")}`;
}

export function RecetaWidget({
	apiBaseUrl,
	embedded = false,
	className,
	slug,
	slugs,
	query,
	category,
	limit,
	lang,
}: RecetaWidgetProps) {
	const isEn = Boolean(lang?.toLowerCase().startsWith("en"));
	const isFilteredMode = Boolean(slug || slugs || query || category);

	const [recipes, setRecipes] = useState<RecipeData[]>([]);
	const [activeIndex, setActiveIndex] = useState(0);
	const [imageSrc, setImageSrc] = useState("");
	const [loading, setLoading] = useState(true);
	const [switching, setSwitching] = useState(false);
	const [error, setError] = useState<string | null>(null);

	// Internal sheet state (Ingredients + Steps carousel)
	const [sheetOpen, setSheetOpen] = useState(false);
	const [sheetTab, setSheetTab] = useState<"ingredients" | "steps">(
		"ingredients",
	);
	const [checkedIngredients, setCheckedIngredients] = useState<
		Record<number, boolean>
	>({});
	const [stepIndex, setStepIndex] = useState(0);

	const currentIdRef = useRef<string | null>(null);
	const dialogRef = useRef<HTMLDialogElement | null>(null);

	const activeRecipe = recipes[activeIndex] ?? null;

	// Sync native <dialog> Top-Layer modal with sheetOpen state
	useEffect(() => {
		const dialog = dialogRef.current;
		if (!dialog) return;
		if (sheetOpen && !dialog.open) {
			dialog.showModal();
		} else if (!sheetOpen && dialog.open) {
			dialog.close();
		}
	}, [sheetOpen]);

	const resetSheetForRecipe = useCallback(() => {
		setCheckedIngredients({});
		setStepIndex(0);
	}, []);

	const showRecipeAt = useCallback(
		async (list: RecipeData[], nextIdx: number) => {
			const target = list[nextIdx];
			if (!target) return;
			setSwitching(true);
			const nextImg = resolveImageUrl(target.imagePath, apiBaseUrl);
			await preloadImage(nextImg);
			currentIdRef.current = target.id;
			setActiveIndex(nextIdx);
			setImageSrc(nextImg);
			resetSheetForRecipe();
			setSwitching(false);
		},
		[apiBaseUrl, resetSheetForRecipe],
	);

	const fetchRandomRecipe = useCallback(
		async (isInitial = false) => {
			if (isInitial) {
				setLoading(true);
			} else {
				setSwitching(true);
			}
			setError(null);

			try {
				const base = resolveBase(apiBaseUrl);
				const params = new URLSearchParams({ t: String(Date.now()) });
				if (currentIdRef.current) {
					params.set("exclude", currentIdRef.current);
				}

				const res = await fetch(`${base}/api/random?${params.toString()}`, {
					cache: "no-store",
				});
				if (!res.ok) throw new Error(`HTTP ${res.status}`);
				const data = (await res.json()) as RecipeData;
				const nextImg = resolveImageUrl(data.imagePath, apiBaseUrl);

				await preloadImage(nextImg);
				currentIdRef.current = data.id;
				setRecipes([data]);
				setActiveIndex(0);
				setImageSrc(nextImg);
				resetSheetForRecipe();
			} catch {
				setError(
					isEn ? "Could not load another recipe." : "No se pudo cargar otra receta.",
				);
			} finally {
				setLoading(false);
				setSwitching(false);
			}
		},
		[apiBaseUrl, resetSheetForRecipe],
	);

	const fetchFilteredRecipes = useCallback(async () => {
		setLoading(true);
		setError(null);
		setSheetOpen(false);

		try {
			const base = resolveBase(apiBaseUrl);
			const params = new URLSearchParams();
			if (slug) params.set("slug", slug);
			if (slugs) params.set("slugs", slugs);
			if (query) params.set("query", query);
			if (category) params.set("category", category);
			if (limit) params.set("limit", limit);

			const res = await fetch(`${base}/api/recipes?${params.toString()}`, {
				cache: "no-store",
			});
			if (!res.ok) throw new Error(`HTTP ${res.status}`);
			const data = (await res.json()) as { recipes?: RecipeData[] };
			const list = data.recipes ?? [];

			if (list.length === 0) {
				setRecipes([]);
				setImageSrc("");
				setError(
					isEn
						? "No recipes found for that filter."
						: "No se encontraron recetas para ese filtro.",
				);
				return;
			}

			const firstImg = resolveImageUrl(list[0].imagePath, apiBaseUrl);
			await preloadImage(firstImg);
			currentIdRef.current = list[0].id;
			setRecipes(list);
			setActiveIndex(0);
			setImageSrc(firstImg);
			resetSheetForRecipe();
		} catch {
			setError(isEn ? "Error loading recipes." : "Error cargando recetas.");
		} finally {
			setLoading(false);
		}
	}, [apiBaseUrl, slug, slugs, query, category, limit, resetSheetForRecipe]);

	useEffect(() => {
		if (isFilteredMode) {
			void fetchFilteredRecipes();
		} else {
			void fetchRandomRecipe(true);
		}
	}, [isFilteredMode, fetchFilteredRecipes, fetchRandomRecipe]);

	// Preload step images in background when sheet opens
	useEffect(() => {
		if (!sheetOpen || !activeRecipe) return;
		for (const s of activeRecipe.steps) {
			if (s.imagePath) {
				void preloadImage(resolveImageUrl(s.imagePath, apiBaseUrl));
			}
		}
	}, [sheetOpen, activeRecipe, apiBaseUrl]);

	if (loading && !activeRecipe) {
		return (
			<div
				className={cn(
					"relative flex h-full w-full flex-col justify-end overflow-hidden bg-[#1a1a1a] p-5",
					embedded ? "rounded-none" : "aspect-[4/5] max-w-[380px] rounded-[20px]",
					className,
				)}
				style={embedded ? { width: "100%", height: "100%" } : undefined}
			>
				<div className="flex items-end justify-between gap-4">
					<div className="space-y-2">
						<div className="h-5 w-36 animate-pulse rounded bg-white/10" />
						<div className="h-3.5 w-24 animate-pulse rounded bg-white/10" />
					</div>
					<div className="h-9 w-20 animate-pulse rounded-full bg-white/15" />
				</div>
			</div>
		);
	}

	if (!activeRecipe) {
		return (
			<div
				className={cn(
					"relative flex h-full w-full flex-col items-center justify-center bg-[#1a1a1a] p-6 text-center text-white",
					embedded
						? "rounded-none"
						: "aspect-[4/5] max-w-[380px] rounded-[20px] border border-white/10",
					className,
				)}
				style={embedded ? { width: "100%", height: "100%" } : undefined}
			>
				<p className="text-sm font-medium text-white/80">
					{error || (isEn ? "No results" : "Sin resultados")}
				</p>
				<button
					type="button"
					onClick={() => void fetchRandomRecipe(false)}
					className="mt-4 inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full bg-white px-4 text-xs font-medium text-black"
				>
					{isEn ? "Show random recipe" : "Ver receta aleatoria"}
				</button>
			</div>
		);
	}

	const metaParts = [activeRecipe.category, activeRecipe.timeLabel].filter(
		Boolean,
	);
	const hasMultiple = recipes.length > 1;
	const hasDetails =
		activeRecipe.ingredients.length > 0 || activeRecipe.steps.length > 0;
	const currentStep = activeRecipe.steps[stepIndex];

	return (
		<article
			className={cn(
				"group relative flex flex-1 flex-col overflow-hidden bg-[#1a1a1a] text-white select-none",
				embedded
					? "rounded-none"
					: "aspect-[4/5] max-w-[380px] rounded-[20px] border border-white/10",
				className,
			)}
			style={embedded ? { width: "100%", height: "100%" } : undefined}
		>
			{imageSrc && (
				<img
					src={imageSrc}
					alt={activeRecipe.title}
					className={cn(
						"absolute inset-0 h-full w-full object-cover transition-all duration-500 ease-out",
						switching
							? "scale-[1.03] opacity-70 blur-[1px]"
							: "scale-100 opacity-100",
					)}
				/>
			)}

			<div
				className="pointer-events-none absolute inset-x-0 bottom-0 h-52"
				style={{
					background:
						"linear-gradient(to top, rgba(0,0,0,0.92) 0%, rgba(0,0,0,0.56) 52%, rgba(0,0,0,0) 100%)",
				}}
			/>

			{/* Bottom: full-width title + clean action row (zero top clutter, no category) */}
			<div className="relative mt-auto flex flex-col gap-3 p-5">
				<button
					type="button"
					onClick={() => hasDetails && setSheetOpen(true)}
					style={{ textShadow: "0 1px 10px rgba(0,0,0,0.6)" }}
					className="line-clamp-2 block w-full cursor-pointer text-left text-[17px] font-semibold tracking-[-0.3px] text-white leading-snug hover:underline decoration-white/50 underline-offset-2"
				>
					{activeRecipe.title}
				</button>

				{error && <p className="text-[11px] text-red-300">{error}</p>}

				<div className="flex items-center gap-2">
					{hasDetails ? (
						<button
							type="button"
							onClick={() => setSheetOpen(true)}
							aria-label="Ver ingredientes y pasos"
							className="inline-flex h-9 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-full bg-white px-4 text-xs font-medium text-black transition-opacity duration-150 hover:opacity-90 active:scale-[0.98]"
						>
							<BookOpen className="h-3.5 w-3.5" />
							<span>{isEn ? "View recipe" : "Ver receta"}</span>
						</button>
					) : (
						<a
							href={activeRecipe.recipeUrl}
							target="_blank"
							rel="noopener noreferrer"
							className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-full bg-white px-4 text-xs font-medium text-black transition-opacity duration-150 hover:opacity-90"
						>
							<span>{isEn ? "View recipe" : "Ver receta"}</span>
							<ArrowUpRight className="h-3.5 w-3.5" />
						</a>
					)}

					{hasMultiple ? (
						<div
							className="inline-flex h-9 shrink-0 items-center gap-0.5 rounded-full bg-black/60 px-1 backdrop-blur-md"
							style={{ border: "1px solid rgba(255,255,255,0.16)" }}
						>
							<button
								type="button"
								aria-label="Receta anterior"
								onClick={() =>
									void showRecipeAt(
										recipes,
										(activeIndex - 1 + recipes.length) % recipes.length,
									)
								}
								className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-white/85 transition hover:bg-white/15 hover:text-white"
							>
								<ChevronLeft className="h-3.5 w-3.5" />
							</button>
							<span className="px-1 text-[11px] font-medium tabular-nums text-white/90">
								{activeIndex + 1}/{recipes.length}
							</span>
							<button
								type="button"
								aria-label="Receta siguiente"
								onClick={() =>
									void showRecipeAt(recipes, (activeIndex + 1) % recipes.length)
								}
								className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-white/85 transition hover:bg-white/15 hover:text-white"
							>
								<ChevronRight className="h-3.5 w-3.5" />
							</button>
						</div>
					) : (
						!isFilteredMode && (
							<button
								type="button"
								disabled={switching}
								onClick={() => void fetchRandomRecipe(false)}
								aria-label={isEn ? "Show another recipe" : "Ver otra receta"}
								title={isEn ? "Another recipe" : "Otra receta"}
								className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full bg-black/60 text-white backdrop-blur-md transition hover:bg-black/80 active:scale-[0.95] disabled:cursor-wait disabled:opacity-60"
								style={{ border: "1px solid rgba(255,255,255,0.16)" }}
							>
								<RefreshCw
									className={cn(
										"h-3.5 w-3.5 transition-transform duration-300",
										switching && "animate-spin",
									)}
								/>
							</button>
						)
					)}
				</div>
			</div>

			{/* Native Top-Layer <dialog>: side-by-side vertical photo + steps on both desktop and mobile */}
			<dialog
				ref={dialogRef}
				onClose={() => setSheetOpen(false)}
				onClick={(e) => {
					if (e.target === dialogRef.current) setSheetOpen(false);
				}}
				className="m-auto w-[min(95vw,760px)] max-w-none overflow-hidden rounded-[22px] bg-[#141414] p-0 text-white backdrop:bg-black/80 backdrop:backdrop-blur-md"
				style={{ border: "1px solid rgba(255,255,255,0.12)" }}
			>
				{sheetOpen && (
					<div className="grid grid-cols-1 md:grid-cols-12">
						{/* Desktop-only full-height left vertical photo column */}
						<div className="relative hidden bg-black md:col-span-5 md:block md:min-h-[460px]">
							<img
								src={
									sheetTab === "steps" && currentStep?.imagePath
										? resolveImageUrl(currentStep.imagePath, apiBaseUrl)
										: imageSrc
								}
								alt={
									sheetTab === "steps" && currentStep?.title
										? currentStep.title
										: activeRecipe.title
								}
								className="h-full w-full object-cover transition-opacity duration-300"
							/>
							{sheetTab === "steps" && activeRecipe.steps.length > 0 && (
								<span className="absolute bottom-3 left-3 rounded-full bg-black/70 px-2.5 py-1 text-[11px] font-medium text-white backdrop-blur-md">
									{isEn
										? `Step ${stepIndex + 1} of ${activeRecipe.steps.length}`
										: `Paso ${stepIndex + 1} de ${activeRecipe.steps.length}`}
								</span>
							)}
						</div>

						{/* Right column on desktop / main column on mobile */}
						<div className="flex flex-col justify-between p-4 sm:p-5 md:col-span-7 md:p-6">
							<div>
								<div className="flex items-start justify-between gap-3">
									<div className="min-w-0">
										<h3 className="text-base font-semibold tracking-[-0.3px] leading-snug text-white sm:text-lg">
											{activeRecipe.title}
										</h3>
										{metaParts.length > 0 && (
											<p className="mt-0.5 text-xs text-white/55">
												{metaParts.join(" · ")}
											</p>
										)}
									</div>
									<button
										type="button"
										onClick={() => setSheetOpen(false)}
										aria-label="Cerrar receta"
										className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full bg-white/10 text-white/80 transition hover:bg-white/20 hover:text-white"
									>
										<X className="h-4 w-4" />
									</button>
								</div>

								{/* Minimal segmented tabs */}
								<div className="mt-3.5 grid grid-cols-2 gap-1 rounded-full bg-black/60 p-1">
									<button
										type="button"
										onClick={() => setSheetTab("ingredients")}
										className={cn(
											"cursor-pointer rounded-full py-1.5 text-xs font-medium transition-colors",
											sheetTab === "ingredients"
												? "bg-white text-black"
												: "text-white/65 hover:text-white",
										)}
									>
										{isEn ? "Ingredients" : "Ingredientes"} ({activeRecipe.ingredients.length})
									</button>
									<button
										type="button"
										onClick={() => setSheetTab("steps")}
										className={cn(
											"cursor-pointer rounded-full py-1.5 text-xs font-medium transition-colors",
											sheetTab === "steps"
												? "bg-white text-black"
												: "text-white/65 hover:text-white",
										)}
									>
										{isEn ? "Steps" : "Pasos"} ({activeRecipe.steps.length})
									</button>
								</div>

								{/* Tab content */}
								{sheetTab === "ingredients" ? (
									<ul className="mt-4 grid max-h-[52vh] grid-cols-1 gap-1 overflow-y-auto pr-1 md:max-h-[300px]">
										{activeRecipe.ingredients.map((ing, idx) => {
											const checked = Boolean(checkedIngredients[idx]);
											return (
												<li key={`${ing.name}-${idx}`}>
													<button
														type="button"
														onClick={() =>
															setCheckedIngredients((prev) => ({
																...prev,
																[idx]: !prev[idx],
															}))
														}
														className="flex w-full cursor-pointer items-start gap-2.5 rounded-lg px-2 py-1.5 text-left transition hover:bg-white/5"
													>
														<span
															className={cn(
																"mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-[4px] border transition-colors",
																checked
																	? "border-white bg-white text-black"
																	: "border-white/30 bg-transparent",
															)}
														>
															{checked && (
																<Check className="h-3 w-3 stroke-[2.5]" />
															)}
														</span>
														<span
															className={cn(
																"flex flex-1 items-baseline justify-between gap-3 text-[13px] leading-snug transition-opacity",
																checked
																	? "line-through opacity-45"
																	: "text-white/90",
															)}
														>
															<span>{ing.name}</span>
															{ing.quantity && (
																<span className="shrink-0 text-right text-[12px] font-medium tabular-nums text-white/60">
																	{ing.quantity}
																</span>
															)}
														</span>
													</button>
												</li>
											);
										})}
									</ul>
								) : (
									/* Steps tab: on mobile, vertical 9:15 photo on LEFT + step text on RIGHT */
									<div className="mt-4 grid grid-cols-12 items-start gap-3.5 md:mt-5 md:block">
										{/* Mobile vertical photo column (left) */}
										<div className="relative col-span-5 aspect-[9/15] overflow-hidden rounded-[12px] bg-black md:hidden">
											<img
												src={
													currentStep?.imagePath
														? resolveImageUrl(currentStep.imagePath, apiBaseUrl)
														: imageSrc
												}
												alt={currentStep?.title || activeRecipe.title}
												className="h-full w-full object-cover"
											/>
											{activeRecipe.steps.length > 0 && (
												<span className="absolute bottom-2 left-2 rounded-full bg-black/75 px-2 py-0.5 text-[10px] font-medium tabular-nums text-white backdrop-blur-md">
													{stepIndex + 1}/{activeRecipe.steps.length}
												</span>
											)}
										</div>

										{/* Step text column (right on mobile, full width in right col on desktop) */}
										<div className="col-span-7 min-h-[180px] space-y-2 md:min-h-[190px] md:space-y-2.5">
											{currentStep ? (
												<>
													{currentStep.title && (
														<h4 className="text-[14px] font-semibold leading-snug text-white md:text-base">
															{currentStep.title}
														</h4>
													)}
													<p className="text-[13px] leading-relaxed text-white/80 md:text-sm">
														{currentStep.body}
													</p>
												</>
											) : (
												<p className="text-xs text-white/55">
													{isEn ? "No steps available." : "Sin pasos disponibles."}
												</p>
											)}
										</div>
									</div>
								)}
							</div>

							{/* Footer controls */}
							<div className="mt-5 flex items-center justify-between gap-2 border-t border-white/10 pt-3.5 md:mt-6 md:pt-4">
								<a
									href={activeRecipe.recipeUrl}
									target="_blank"
									rel="noopener noreferrer"
									className="inline-flex items-center gap-1 text-xs font-medium text-white/70 transition hover:text-white"
								>
									recetaspati.com
									<ArrowUpRight className="h-3.5 w-3.5" />
								</a>

								{sheetTab === "steps" && activeRecipe.steps.length > 1 && (
									<div className="flex items-center gap-1.5">
										<button
											type="button"
											disabled={stepIndex === 0}
											onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
											className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-full bg-white/10 px-2.5 text-xs font-medium text-white transition hover:bg-white/20 disabled:cursor-not-allowed disabled:opacity-35 sm:px-3"
										>
											<ChevronLeft className="h-3.5 w-3.5" />
											<span>{isEn ? "Prev" : "Ant."}</span>
										</button>
										<button
											type="button"
											disabled={stepIndex >= activeRecipe.steps.length - 1}
											onClick={() =>
												setStepIndex((i) =>
													Math.min(activeRecipe.steps.length - 1, i + 1),
												)
											}
											className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-full bg-white px-2.5 text-xs font-medium text-black transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-35 sm:px-3"
										>
											<span>{isEn ? "Next" : "Sig."}</span>
											<ChevronRight className="h-3.5 w-3.5" />
										</button>
									</div>
								)}
							</div>
						</div>
					</div>
				)}
			</dialog>
		</article>
	);
}
