import { Moon, RotateCcw, Sun } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { EmbedCodeCard, type MfeParams } from "@/components/EmbedCodeCard";
import {
	type DropPosition,
	SortableMfeCard,
} from "@/components/SortableMfeCard";
import { GalleryCard } from "@/components/ui/bento-card";
import {
	MICROFRONTENDS,
	type MicrofrontendItem,
	ROUTER_BASE_URL,
} from "@/registry/microfrontends";

const THEME_STORAGE_KEY = "mfe_hub_theme";
const LANG_STORAGE_KEY = "mfe_hub_lang";
const MASONRY_STORAGE_KEY = "mfe_hub_masonry_v1";

type ColumnsState = [string[], string[], string[], string[]];

type DropTarget =
	| { kind: "card"; id: string; position: DropPosition }
	| { kind: "column"; colIndex: number }
	| null;

// Balanced default 4-column masonry (Col 0 has Intro + Profile at top, Col 3 has EmbedCodeCard at top)
const DEFAULT_COLUMNS: ColumnsState = [
	["profile", "wally", "analytics"],
	["ask", "perretex", "alejandro-3d", "shrek"],
	["recetaspati-ask", "recetaspati", "clevergy-cards", "github-activity"],
	["alps2alps-ask", "clevergy-game", "strava", "clevergy-carnets"],
];

function buildDefaultColumns(): ColumnsState {
	const allIds = new Set(MICROFRONTENDS.map((m) => m.id));
	const placed = new Set<string>();
	const cols: ColumnsState = [[], [], [], []];

	DEFAULT_COLUMNS.forEach((col, cIdx) => {
		for (const id of col) {
			if (allIds.has(id) && !placed.has(id)) {
				cols[cIdx].push(id);
				placed.add(id);
			}
		}
	});

	// Place any newly added MFE into the shortest column
	for (const m of MICROFRONTENDS) {
		if (!placed.has(m.id)) {
			let shortest = 0;
			for (let i = 1; i < 4; i++) {
				if (cols[i].length < cols[shortest].length) shortest = i;
			}
			cols[shortest].push(m.id);
			placed.add(m.id);
		}
	}
	return cols;
}

function loadSavedColumns(): ColumnsState {
	const fallback = buildDefaultColumns();
	try {
		const raw = window.localStorage.getItem(MASONRY_STORAGE_KEY);
		if (!raw) return fallback;
		const parsed = JSON.parse(raw);
		if (!Array.isArray(parsed) || parsed.length !== 4) return fallback;

		const validIds = new Set(MICROFRONTENDS.map((m) => m.id));
		const seen = new Set<string>();
		const cols: ColumnsState = [[], [], [], []];

		for (let i = 0; i < 4; i++) {
			const src = Array.isArray(parsed[i]) ? parsed[i] : [];
			for (const id of src) {
				if (typeof id === "string" && validIds.has(id) && !seen.has(id)) {
					cols[i].push(id);
					seen.add(id);
				}
			}
		}

		// Append any new MFEs not yet in saved layout (profile always prepends to Col 0, ask to Col 1)
		for (const m of MICROFRONTENDS) {
			if (!seen.has(m.id)) {
				if (m.id === "profile") {
					cols[0].unshift(m.id);
				} else if (m.id === "ask") {
					cols[1].unshift(m.id);
				} else {
					let shortest = 0;
					for (let i = 1; i < 4; i++) {
						if (cols[i].length < cols[shortest].length) shortest = i;
					}
					cols[shortest].push(m.id);
				}
				seen.add(m.id);
			}
		}
		return cols;
	} catch {
		return fallback;
	}
}

export function App() {
	const [paramsByMfe, setParamsByMfe] = useState<Record<string, MfeParams>>({});
	const [columns, setColumns] = useState<ColumnsState>(() =>
		loadSavedColumns(),
	);
	const [draggingId, setDraggingId] = useState<string | null>(null);
	const [dropTarget, setDropTarget] = useState<DropTarget>(null);

	const [theme, setTheme] = useState<"dark" | "light">(() => {
		try {
			return window.localStorage.getItem(THEME_STORAGE_KEY) === "light"
				? "light"
				: "dark";
		} catch {
			return "dark";
		}
	});

	const [lang, setLang] = useState<"es" | "en">(() => {
		try {
			return window.localStorage.getItem(LANG_STORAGE_KEY) === "en"
				? "en"
				: "es";
		} catch {
			return "es";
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

	useEffect(() => {
		document.documentElement.lang = lang;
		try {
			window.localStorage.setItem(LANG_STORAGE_KEY, lang);
		} catch {
			// ignore storage errors
		}
	}, [lang]);

	useEffect(() => {
		try {
			window.localStorage.setItem(MASONRY_STORAGE_KEY, JSON.stringify(columns));
		} catch {
			// ignore storage errors
		}
	}, [columns]);

	const isLight = theme === "light";
	const isEn = lang === "en";
	const defaultColumns = useMemo(() => buildDefaultColumns(), []);
	const isCustomLayout = useMemo(
		() => JSON.stringify(columns) !== JSON.stringify(defaultColumns),
		[columns, defaultColumns],
	);

	function handleChangeParams(mfeName: string, nextParams: MfeParams) {
		setParamsByMfe((prev) => ({
			...prev,
			[mfeName]: nextParams,
		}));
	}

	function moveItem(
		sourceId: string,
		target:
			| { kind: "card"; targetId: string; position: DropPosition }
			| { kind: "column"; colIndex: number },
	) {
		setColumns((prev) => {
			// Remove sourceId from whichever column holds it
			const next: ColumnsState = [
				prev[0].filter((id) => id !== sourceId),
				prev[1].filter((id) => id !== sourceId),
				prev[2].filter((id) => id !== sourceId),
				prev[3].filter((id) => id !== sourceId),
			];

			if (target.kind === "column") {
				next[target.colIndex].push(sourceId);
				return next;
			}

			for (let c = 0; c < 4; c++) {
				const idx = next[c].indexOf(target.targetId);
				if (idx !== -1) {
					const insertAt = target.position === "before" ? idx : idx + 1;
					next[c].splice(insertAt, 0, sourceId);
					return next;
				}
			}
			return prev;
		});
	}

	function handleDropOnCard(targetId: string, position: DropPosition) {
		if (draggingId && draggingId !== targetId) {
			moveItem(draggingId, { kind: "card", targetId, position });
		}
		setDraggingId(null);
		setDropTarget(null);
	}

	function handleDropOnColumn(colIndex: number) {
		if (draggingId) {
			moveItem(draggingId, { kind: "column", colIndex });
		}
		setDraggingId(null);
		setDropTarget(null);
	}

	function handleDragEnd() {
		setDraggingId(null);
		setDropTarget(null);
	}

	const byId = useMemo(
		() => new Map(MICROFRONTENDS.map((m) => [m.id, m])),
		[],
	);

	function renderColumnItems(colIndex: number) {
		const items = columns[colIndex]
			.map((id) => byId.get(id))
			.filter((m): m is MicrofrontendItem => Boolean(m));

		const isColEndTarget =
			draggingId !== null &&
			dropTarget?.kind === "column" &&
			dropTarget.colIndex === colIndex;

		return (
			<>
				{items.map((item) => {
					const mfeParams = paramsByMfe[item.mfeName];
					const effectiveParams: MfeParams | undefined =
						lang === "en"
							? { lang: "en", ...mfeParams }
							: mfeParams;
					return (
						<SortableMfeCard
							key={item.id}
							item={item}
							baseUrl={ROUTER_BASE_URL}
							params={effectiveParams}
							theme={theme}
							lang={lang}
							isDragging={draggingId === item.id}
							dropPosition={
								dropTarget?.kind === "card" && dropTarget.id === item.id
									? dropTarget.position
									: null
							}
							onDragStart={setDraggingId}
							onDragOverCard={(id, position) =>
								setDropTarget({ kind: "card", id, position })
							}
							onDropOnCard={handleDropOnCard}
							onDragEnd={handleDragEnd}
						/>
					);
				})}

				{/* Bottom column drop zone — appears while dragging so you can drop at the end of any column */}
				{draggingId && (
					<div
						onDragOver={(e) => {
							e.preventDefault();
							e.dataTransfer.dropEffect = "move";
							setDropTarget({ kind: "column", colIndex });
						}}
						onDrop={(e) => {
							e.preventDefault();
							handleDropOnColumn(colIndex);
						}}
						className={`flex min-h-[96px] items-center justify-center rounded-[20px] border-2 border-dashed text-xs font-medium transition-colors ${
							isColEndTarget
								? isLight
									? "border-zinc-900 bg-zinc-200/70 text-zinc-900"
									: "border-white/70 bg-white/10 text-white"
								: isLight
									? "border-zinc-300 text-zinc-400"
									: "border-white/15 text-white/35"
						}`}
					>
						{isEn ? "Drop here" : "Soltar aquí"}
					</div>
				)}
			</>
		);
	}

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

							<div className="flex shrink-0 items-center gap-1.5">
								{isCustomLayout && (
									<button
										type="button"
										onClick={() => setColumns(defaultColumns)}
										aria-label={
											isEn ? "Reset original layout" : "Restablecer orden original"
										}
										title={isEn ? "Reset layout" : "Restablecer orden"}
										className={`inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full transition-colors ${
											isLight
												? "bg-zinc-100 text-zinc-600 hover:bg-zinc-200 hover:text-zinc-950"
												: "bg-white/10 text-white/70 hover:bg-white/20 hover:text-white"
										}`}
									>
										<RotateCcw className="h-3.5 w-3.5" />
									</button>
								)}
								<div
									role="group"
									aria-label={isEn ? "Language" : "Idioma"}
									className={`inline-flex h-8 items-center rounded-full p-0.5 text-[11px] font-medium ${
										isLight ? "bg-zinc-100" : "bg-white/10"
									}`}
								>
									{(["es", "en"] as const).map((code) => {
										const active = lang === code;
										return (
											<button
												key={code}
												type="button"
												onClick={() => setLang(code)}
												aria-pressed={active}
												className={`h-7 cursor-pointer rounded-full px-2 uppercase transition-colors ${
													active
														? isLight
															? "bg-zinc-900 text-white"
															: "bg-white text-black"
														: isLight
															? "text-zinc-500 hover:text-zinc-950"
															: "text-white/60 hover:text-white"
												}`}
											>
												{code}
											</button>
										);
									})}
								</div>
								<button
									type="button"
									onClick={() => setTheme(isLight ? "dark" : "light")}
									aria-label={
										isLight
											? isEn
												? "Switch to dark mode"
												: "Cambiar a modo oscuro"
											: isEn
												? "Switch to light mode"
												: "Cambiar a modo claro"
									}
									title={
										isLight
											? isEn
												? "Dark mode"
												: "Modo oscuro"
											: isEn
												? "Light mode"
												: "Modo claro"
									}
									className={`inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full transition-colors ${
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
						</div>
						<p
							className={`mt-3 text-sm leading-5 ${
								isLight ? "text-zinc-500" : "text-white/60"
							}`}
						>
							{isEn
								? "Interactive microfrontends from my most fun projects."
								: "Microfrontends interactivos de mis proyectos más divertidos."}
						</p>
					</GalleryCard>

					{renderColumnItems(0)}
				</div>

				{/* Column 1 */}
				<div className="flex flex-col gap-5">{renderColumnItems(1)}</div>

				{/* Column 2 */}
				<div className="flex flex-col gap-5">{renderColumnItems(2)}</div>

				{/* Column 3: Interactive Playground & Embed (top on desktop, bottom-most on mobile) + MFEs */}
				<div className="flex flex-col gap-5">
					<div className="order-last lg:order-first">
						<EmbedCodeCard
							paramsByMfe={paramsByMfe}
							onChangeParams={handleChangeParams}
							theme={theme}
							lang={lang}
						/>
					</div>
					{renderColumnItems(3)}
				</div>
			</div>
		</main>
	);
}
