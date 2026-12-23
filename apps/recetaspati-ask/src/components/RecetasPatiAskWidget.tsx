import {
	ArrowUp,
	ArrowUpRight,
	Clock,
	Loader2,
	Maximize2,
	RotateCcw,
	X,
} from "lucide-react";
import {
	Fragment,
	type FormEvent,
	type ReactNode,
	useCallback,
	useEffect,
	useRef,
	useState,
} from "react";
import { cn } from "../lib/utils";

const PATI_AVATAR_URL =
	"https://recetaspati.com/cdn-cgi/image/width=80,quality=75,fit=scale-down,format=auto/media/brand/pati-avatar.jpg";

export interface RecipeCardItem {
	id: string;
	slug: string;
	title: string;
	category: string;
	totalMinutes: number;
	timeLabel: string | null;
	servings: number | null;
	imagePath: string;
	recipeUrl: string;
}

interface ParsedIngredient {
	name: string;
	quantity?: string;
}

interface AskRecipesResponse {
	engine: string;
	totalCatalog: number;
	message: string;
	recipes: RecipeCardItem[];
	ingredients?: ParsedIngredient[];
	steps?: string[];
	quickReplies?: string[];
}

interface ChatMessage {
	id: string;
	role: "user" | "assistant";
	content: string;
	recipes?: RecipeCardItem[];
	ingredients?: ParsedIngredient[];
	steps?: string[];
	quickReplies?: string[];
	loading?: boolean;
}

export type PatiAskLayout = "card" | "compact" | "full";
export type PatiAskSize = "sm" | "md" | "lg";

export interface RecetasPatiAskWidgetProps {
	apiBaseUrl?: string;
	embedded?: boolean;
	layout?: PatiAskLayout;
	size?: PatiAskSize;
	lang?: string;
	accent?: string;
	placeholder?: string;
	question?: string;
	className?: string;
}

const COPY = {
	es: {
		title: "¿Qué cocinamos hoy?",
		subtitle: "Busca por ingrediente, tiempo o antojo",
		placeholder: "Ej: no sé qué cenar hoy, ingredientes de...",
		viewRecipe: "Ver receta",
		reset: "Nueva búsqueda",
		expand: "Abrir en grande",
		close: "Cerrar",
		send: "Buscar recetas",
		loading: "Buscando en el recetario...",
		error: "No pude buscar ahora mismo. Prueba de nuevo.",
		row1: [
			"no sé qué cenar hoy",
			"algo dulce en 15 min",
			"tengo boniato en casa",
			"en air fryer",
			"cena ligera y rápida",
		],
		row2: [
			"postre con chocolate",
			"desayuno saludable",
			"receta con pollo",
			"galletas rápidas",
			"algo con aguacate",
		],
	},
	en: {
		title: "What shall we cook?",
		subtitle: "Search by ingredient, time, or craving",
		placeholder: "e.g. quick dinner tonight, ingredients for...",
		viewRecipe: "View recipe",
		reset: "New search",
		expand: "Expand",
		close: "Close",
		send: "Find recipes",
		loading: "Searching Pati's recipes...",
		error: "Couldn't search right now. Please try again.",
		row1: [
			"quick dinner tonight",
			"something sweet in 15 min",
			"with sweet potato",
			"air fryer ideas",
			"light healthy dinner",
		],
		row2: [
			"chocolate dessert",
			"healthy breakfast",
			"chicken recipe",
			"quick cookies",
			"something with avocado",
		],
	},
} as const;

function resolveMediaUrl(imagePath: string, apiBaseUrl: string): string {
	if (!imagePath) return "";
	if (imagePath.startsWith("http")) return imagePath;
	const base = apiBaseUrl.replace(/\/+$/, "");
	return `${base}/${imagePath.replace(/^\/+/, "")}`;
}

function isOnRecetasPatiHost(): boolean {
	if (typeof window === "undefined") return false;
	return window.location.hostname.toLowerCase().includes("recetaspati.com");
}

function renderBold(text: string): ReactNode {
	const parts = text.split(/(\*\*[^*]+\*\*)/g);
	return parts.map((p, idx) => {
		if (p.startsWith("**") && p.endsWith("**") && p.length > 4) {
			return (
				<strong
					key={idx}
					className="font-semibold text-[var(--mfe-fg,#ffffff)]"
				>
					{p.slice(2, -2)}
				</strong>
			);
		}
		return <Fragment key={idx}>{p}</Fragment>;
	});
}

function MarqueeRow({
	items,
	direction,
	onPick,
}: {
	items: readonly string[];
	direction: "left" | "right";
	onPick: (q: string) => void;
}) {
	const doubled = [...items, ...items];
	return (
		<div className="pati-marquee-mask w-full overflow-hidden py-0.5">
			<div
				className={
					direction === "left"
						? "pati-marquee-left gap-1.5"
						: "pati-marquee-right gap-1.5"
				}
			>
				{doubled.map((q, idx) => (
					<button
						key={`${q}-${idx}`}
						type="button"
						onClick={() => onPick(q)}
						className={cn(
							"shrink-0 cursor-pointer whitespace-nowrap rounded-full px-3 py-1.5 text-[11.5px] leading-none transition-colors",
							"border border-[var(--mfe-border,rgba(255,255,255,0.1))]",
							"bg-[var(--mfe-surface-subtle,rgba(255,255,255,0.05))] text-[var(--mfe-fg-muted,rgba(255,255,255,0.72))]",
							"hover:border-transparent hover:bg-[var(--pati-accent,#E85D2F)] hover:text-white",
						)}
					>
						{q}
					</button>
				))}
			</div>
		</div>
	);
}

export function RecetasPatiAskWidget({
	apiBaseUrl = "",
	embedded = false,
	layout = "card",
	size,
	lang,
	accent = "#E85D2F",
	placeholder,
	question,
	className,
}: RecetasPatiAskWidgetProps) {
	const locale = lang?.toLowerCase().startsWith("en") ? "en" : "es";
	const t = COPY[locale];
	const isCompact = layout === "compact";
	const resolvedSize: PatiAskSize =
		size ?? (layout === "full" ? "lg" : layout === "compact" ? "md" : "sm");
	const sameTab = isOnRecetasPatiHost();

	const [input, setInput] = useState("");
	const [messages, setMessages] = useState<ChatMessage[]>([]);
	const [lastSlugs, setLastSlugs] = useState<string[]>([]);
	const [shownSlugs, setShownSlugs] = useState<string[]>([]);
	const [loading, setLoading] = useState(false);
	const [expanded, setExpanded] = useState(false);
	const [avatarOk, setAvatarOk] = useState(true);

	const dialogRef = useRef<HTMLDialogElement | null>(null);
	const cardScrollRef = useRef<HTMLDivElement | null>(null);
	const modalScrollRef = useRef<HTMLDivElement | null>(null);
	const initialSentRef = useRef<string | null>(null);
	const normalizedBase = apiBaseUrl.replace(/\/+$/, "");

	useEffect(() => {
		const dialog = dialogRef.current;
		if (!dialog) return;
		if (expanded && !dialog.open) dialog.showModal();
		else if (!expanded && dialog.open) dialog.close();
	}, [expanded]);

	useEffect(() => {
		const el = expanded ? modalScrollRef.current : cardScrollRef.current;
		if (el) el.scrollTop = el.scrollHeight;
	}, [messages, expanded]);

	const runSearch = useCallback(
		async (rawText: string) => {
			const q = rawText.trim();
			if (!q || loading) return;

			const userMsg: ChatMessage = {
				id: `u-${Date.now()}`,
				role: "user",
				content: q,
			};
			const assistantId = `a-${Date.now() + 1}`;
			const placeholderMsg: ChatMessage = {
				id: assistantId,
				role: "assistant",
				content: t.loading,
				loading: true,
			};

			// Build rich structured conversation history (including exact titles & slugs shown)
			const historyPayload = messages
				.filter((m) => !m.loading)
				.slice(-6)
				.map((m) => {
					if (m.role === "assistant" && m.recipes?.length) {
						const list = m.recipes
							.map((r, i) => `${i + 1}. "${r.title}" (slug: ${r.slug}, cat: ${r.category})`)
							.join(" | ");
						return {
							role: "assistant" as const,
							content: `${m.content} Recetas mostradas: ${list}`,
						};
					}
					return { role: m.role, content: m.content };
				});

			setMessages((prev) => [...prev, userMsg, placeholderMsg]);
			setInput("");
			setLoading(true);

			try {
				const res = await fetch(`${normalizedBase}/api/ask`, {
					method: "POST",
					headers: { "Content-Type": "application/json" },
					body: JSON.stringify({
						query: q,
						lang: locale,
						history: historyPayload,
						lastSlugs,
						excludeSlugs: shownSlugs.slice(-9),
					}),
				});
				if (!res.ok) throw new Error(`HTTP ${res.status}`);
				const data = (await res.json()) as AskRecipesResponse;
				const nextRecipes = data.recipes ?? [];

				setMessages((prev) =>
					prev.map((m) =>
						m.id === assistantId
							? {
									...m,
									content: data.message || "",
									recipes: nextRecipes,
									ingredients: data.ingredients,
									steps: data.steps,
									quickReplies: data.quickReplies,
									loading: false,
								}
							: m,
					),
				);

				if (nextRecipes.length > 0) {
					const slugs = nextRecipes.map((r) => r.slug);
					setLastSlugs(slugs);
					setShownSlugs((prev) =>
						Array.from(new Set([...prev, ...slugs])).slice(-9),
					);
				}
			} catch {
				setMessages((prev) =>
					prev.map((m) =>
						m.id === assistantId
							? { ...m, content: t.error, loading: false }
							: m,
					),
				);
			} finally {
				setLoading(false);
			}
		},
		[lastSlugs, loading, locale, messages, normalizedBase, shownSlugs, t.error, t.loading],
	);

	useEffect(() => {
		const q = question?.trim();
		if (q && initialSentRef.current !== q) {
			initialSentRef.current = q;
			void runSearch(q);
		}
	}, [question, runSearch]);

	function handleSubmit(e: FormEvent) {
		e.preventDefault();
		void runSearch(input);
	}

	function handleReset() {
		setMessages([]);
		setLastSlugs([]);
		setShownSlugs([]);
		setInput("");
	}

	function renderRecipeCards(recipes: RecipeCardItem[], useGrid: boolean) {
		if (recipes.length === 0) return null;
		const single = recipes.length === 1;

		return (
			<div
				className={cn(
					useGrid && !single
						? "grid grid-cols-1 gap-2.5 sm:grid-cols-3"
						: "flex flex-col gap-2",
				)}
			>
				{recipes.map((recipe) => {
					const imgSrc = resolveMediaUrl(recipe.imagePath, normalizedBase);
					const meta = [recipe.timeLabel, recipe.category]
						.filter(Boolean)
						.join(" · ");

					return (
						<a
							key={recipe.id}
							href={recipe.recipeUrl}
							target={sameTab ? undefined : "_blank"}
							rel={sameTab ? undefined : "noreferrer"}
							className={cn(
								"group/card flex overflow-hidden rounded-xl border border-[var(--mfe-border,rgba(255,255,255,0.1))] bg-[var(--mfe-surface-subtle,rgba(255,255,255,0.05))] transition-all hover:border-[var(--pati-accent,#E85D2F)]/60",
								useGrid && !single ? "sm:flex-col" : "items-center",
							)}
						>
							<div
								className={cn(
									"relative shrink-0 overflow-hidden bg-black/20",
									useGrid && !single
										? "h-20 w-24 sm:h-32 sm:w-full"
										: "h-[64px] w-[64px]",
								)}
							>
								{imgSrc && (
									<img
										src={imgSrc}
										alt={recipe.title}
										loading="lazy"
										className="h-full w-full object-cover transition-transform duration-300 group-hover/card:scale-[1.04]"
									/>
								)}
							</div>

							<div
								className={cn(
									"flex min-w-0 flex-1 flex-col justify-between",
									useGrid && !single ? "p-2.5" : "px-3 py-2",
								)}
							>
								<div className="min-w-0">
									<p className="line-clamp-2 text-[12.5px] font-semibold leading-snug text-[var(--mfe-fg,#ffffff)]">
										{recipe.title}
									</p>
									{meta && (
										<p className="mt-0.5 flex items-center gap-1 truncate text-[11px] text-[var(--mfe-fg-muted,rgba(255,255,255,0.55))]">
											{recipe.timeLabel && (
												<Clock className="h-2.5 w-2.5 shrink-0 opacity-75" />
											)}
											<span className="truncate">{meta}</span>
										</p>
									)}
								</div>

								{useGrid && !single && (
									<span
										className="mt-2 inline-flex items-center gap-0.5 text-[11px] font-semibold"
										style={{ color: "var(--pati-accent, #E85D2F)" }}
									>
										<span>{t.viewRecipe}</span>
										<ArrowUpRight className="h-3 w-3 transition-transform group-hover/card:translate-x-0.5 group-hover/card:-translate-y-0.5" />
									</span>
								)}
							</div>

							{(!useGrid || single) && (
								<div className="pr-2.5 text-[var(--mfe-fg-muted,rgba(255,255,255,0.45))] transition-colors group-hover/card:text-[var(--pati-accent,#E85D2F)]">
									<ArrowUpRight className="h-4 w-4 shrink-0" />
								</div>
							)}
						</a>
					);
				})}
			</div>
		);
	}

	function renderBody(isModal: boolean) {
		const hasMessages = messages.length > 0;
		const useGrid = isModal || isCompact || layout === "full";
		const padX = resolvedSize === "lg" || isModal ? "px-5" : "px-4";

		return (
			<>
				{/* Header */}
				<div
					className={cn(
						"flex shrink-0 items-center justify-between gap-2",
						padX,
						hasMessages
							? "border-b border-[var(--mfe-border,rgba(255,255,255,0.1))] pb-2.5"
							: "pb-1.5",
						embedded && !isModal && layout === "card" ? "pt-6" : "pt-3.5",
					)}
				>
					<div className="flex min-w-0 items-center gap-2.5">
						{avatarOk ? (
							<img
								src={PATI_AVATAR_URL}
								alt="Recetas Pati"
								onError={() => setAvatarOk(false)}
								className="h-8 w-8 shrink-0 rounded-full object-cover"
							/>
						) : (
							<span
								className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white"
								style={{ backgroundColor: "var(--pati-accent, #E85D2F)" }}
							>
								PR
							</span>
						)}
						<div className="min-w-0">
							<h2 className="truncate text-[13.5px] font-semibold leading-tight tracking-tight text-[var(--mfe-fg,#ffffff)]">
								{t.title}
							</h2>
							<p className="truncate text-[11px] leading-tight text-[var(--mfe-fg-muted,rgba(255,255,255,0.55))]">
								{t.subtitle}
							</p>
						</div>
					</div>

					<div className="flex shrink-0 items-center gap-1.5">
						{hasMessages && (
							<button
								type="button"
								onClick={handleReset}
								aria-label={t.reset}
								title={t.reset}
								className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border border-[var(--mfe-border,rgba(255,255,255,0.1))] bg-[var(--mfe-surface-subtle,rgba(255,255,255,0.06))] text-[var(--mfe-fg-muted,rgba(255,255,255,0.6))] transition-colors hover:text-[var(--mfe-fg,#ffffff)]"
							>
								<RotateCcw className="h-3.5 w-3.5" />
							</button>
						)}
						<button
							type="button"
							onClick={() => setExpanded(!isModal)}
							aria-label={isModal ? t.close : t.expand}
							title={isModal ? t.close : t.expand}
							className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border border-[var(--mfe-border,rgba(255,255,255,0.1))] bg-[var(--mfe-surface-subtle,rgba(255,255,255,0.06))] text-[var(--mfe-fg-muted,rgba(255,255,255,0.6))] transition-colors hover:text-[var(--mfe-fg,#ffffff)]"
						>
							{isModal ? (
								<X className="h-3.5 w-3.5" />
							) : (
								<Maximize2 className="h-3.5 w-3.5" />
							)}
						</button>
					</div>
				</div>

				{/* Conversation Thread or Marquee */}
				{hasMessages ? (
					<div
						ref={isModal ? modalScrollRef : cardScrollRef}
						className={cn(
							"pati-scroll min-h-0 flex-1 overflow-y-auto py-3",
							isCompact && !isModal && "max-h-[460px]",
							padX,
						)}
					>
						<div className="flex flex-col gap-3.5">
							{messages.map((msg) =>
								msg.role === "user" ? (
									<div key={msg.id} className="flex justify-end">
										<span className="max-w-[85%] rounded-2xl rounded-br-md bg-[var(--mfe-btn-bg,#ffffff)] px-3 py-1.5 text-[12px] font-medium leading-snug text-[var(--mfe-btn-fg,#000000)]">
											{msg.content}
										</span>
									</div>
								) : (
									<div key={msg.id} className="flex flex-col gap-2.5">
										<p className="text-[12.5px] leading-snug text-[var(--mfe-fg,#ffffff)]/85">
											{renderBold(msg.content)}
										</p>

										{msg.loading && (
											<div
												className={cn(
													useGrid
														? "grid grid-cols-1 gap-2.5 sm:grid-cols-3"
														: "flex flex-col gap-2",
												)}
											>
												{[0, 1, 2].map((i) => (
													<div
														key={i}
														className={cn(
															"animate-pulse rounded-xl bg-[var(--mfe-surface-subtle,rgba(255,255,255,0.07))]",
															useGrid ? "h-36" : "h-[64px]",
														)}
													/>
												))}
											</div>
										)}

										{/* Exact D1 ingredients list */}
										{msg.ingredients && msg.ingredients.length > 0 && (
											<ul className="divide-y divide-[var(--mfe-border,rgba(255,255,255,0.08))] rounded-xl border border-[var(--mfe-border,rgba(255,255,255,0.1))] bg-[var(--mfe-surface-subtle,rgba(255,255,255,0.04))] px-3 py-1">
												{msg.ingredients.map((ing, i) => (
													<li
														key={`${ing.name}-${i}`}
														className="flex items-baseline justify-between gap-3 py-1.5 text-[12px]"
													>
														<span className="text-[var(--mfe-fg,#ffffff)]/90">
															{ing.name}
														</span>
														{ing.quantity && (
															<span className="shrink-0 text-[11px] font-medium tabular-nums text-[var(--mfe-fg-muted,rgba(255,255,255,0.55))]">
																{ing.quantity}
															</span>
														)}
													</li>
												))}
											</ul>
										)}

										{/* Exact D1 steps list */}
										{msg.steps && msg.steps.length > 0 && (
											<ol className="space-y-1.5 rounded-xl border border-[var(--mfe-border,rgba(255,255,255,0.1))] bg-[var(--mfe-surface-subtle,rgba(255,255,255,0.04))] p-3 text-[12px] leading-relaxed text-[var(--mfe-fg,#ffffff)]/85">
												{msg.steps.map((step, i) => (
													<li key={i} className="flex gap-2">
														<span
															className="font-semibold tabular-nums"
															style={{ color: "var(--pati-accent, #E85D2F)" }}
														>
															{i + 1}.
														</span>
														<span>{step}</span>
													</li>
												))}
											</ol>
										)}

										{/* Disambiguation quick-reply chips when multiple recipes were shown */}
										{msg.quickReplies && msg.quickReplies.length > 0 && (
											<div className="flex flex-wrap gap-1.5">
												{msg.quickReplies.map((qr) => (
													<button
														key={qr}
														type="button"
														onClick={() => void runSearch(qr)}
														className="cursor-pointer rounded-full border border-[var(--mfe-border,rgba(255,255,255,0.12))] bg-[var(--mfe-surface-subtle,rgba(255,255,255,0.06))] px-3 py-1.5 text-left text-[11.5px] font-medium text-[var(--mfe-fg,#ffffff)] transition-colors hover:border-transparent hover:bg-[var(--pati-accent,#E85D2F)] hover:text-white"
													>
														{qr}
													</button>
												))}
											</div>
										)}

										{msg.recipes && renderRecipeCards(msg.recipes, useGrid)}
									</div>
								),
							)}
						</div>
					</div>
				) : (
					<div
						className={cn(
							"flex flex-col justify-end gap-1.5 overflow-hidden",
							isCompact && !isModal ? "py-2" : "min-h-0 flex-1 py-3",
						)}
					>
						<MarqueeRow
							items={t.row1}
							direction="left"
							onPick={(q) => void runSearch(q)}
						/>
						{(!isCompact || isModal) && (
							<MarqueeRow
								items={t.row2}
								direction="right"
								onPick={(q) => void runSearch(q)}
							/>
						)}
					</div>
				)}

				{/* Input bar */}
				<form
					onSubmit={handleSubmit}
					className={cn("shrink-0 pb-3.5 pt-1.5", padX)}
				>
					<div className="flex items-center gap-1.5 rounded-full border border-[var(--mfe-border,rgba(255,255,255,0.12))] bg-[var(--mfe-surface-subtle,rgba(255,255,255,0.06))] py-1.5 pl-3.5 pr-1.5 transition-colors focus-within:border-[var(--pati-accent,#E85D2F)]/60">
						<input
							type="text"
							value={input}
							onChange={(e) => setInput(e.target.value)}
							placeholder={placeholder || t.placeholder}
							maxLength={220}
							className="min-w-0 flex-1 bg-transparent text-[12.5px] text-[var(--mfe-fg,#ffffff)] placeholder:text-[var(--mfe-fg-muted,rgba(255,255,255,0.45))] focus:outline-none"
						/>
						<button
							type="submit"
							disabled={loading || !input.trim()}
							aria-label={t.send}
							title={t.send}
							style={{ backgroundColor: "var(--pati-accent, #E85D2F)" }}
							className="inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-35"
						>
							{loading ? (
								<Loader2 className="h-3.5 w-3.5 animate-spin" />
							) : (
								<ArrowUp className="h-3.5 w-3.5" />
							)}
						</button>
					</div>
				</form>
			</>
		);
	}

	return (
		<>
			<section
				style={{ "--pati-accent": accent } as React.CSSProperties}
				className={cn(
					"relative flex w-full flex-col overflow-hidden",
					"bg-[var(--mfe-surface,#141414)] text-[var(--mfe-fg,#ffffff)]",
					embedded
						? isCompact
							? "h-auto"
							: "h-full"
						: "aspect-[4/5] max-w-[380px] rounded-[24px] border border-[var(--mfe-border,rgba(255,255,255,0.1))]",
					className,
				)}
			>
				{renderBody(false)}
			</section>

			<dialog
				ref={dialogRef}
				onCancel={(e) => {
					e.preventDefault();
					setExpanded(false);
				}}
				onClick={(e) => {
					if (e.target === dialogRef.current) setExpanded(false);
				}}
				style={{ "--pati-accent": accent } as React.CSSProperties}
				className="m-auto h-[min(640px,86dvh)] w-[min(680px,94vw)] overflow-hidden rounded-[24px] border border-[var(--mfe-border,rgba(255,255,255,0.12))] bg-[var(--mfe-surface,#141414)] p-0 text-[var(--mfe-fg,#ffffff)] shadow-2xl backdrop:bg-black/70 backdrop:backdrop-blur-xs"
			>
				<div className="flex h-full w-full flex-col">{renderBody(true)}</div>
			</dialog>
		</>
	);
}
