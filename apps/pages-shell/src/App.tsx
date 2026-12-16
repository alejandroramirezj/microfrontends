import { Moon, RotateCcw, Sun } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { EmbedCodeCard, type MfeParams } from "@/components/EmbedCodeCard";
import { SortableMfeCard } from "@/components/SortableMfeCard";
import { GalleryCard } from "@/components/ui/bento-card";
import {
	MICROFRONTENDS,
	type MicrofrontendItem,
	ROUTER_BASE_URL,
} from "@/registry/microfrontends";

const THEME_STORAGE_KEY = "mfe_hub_theme";
const ORDER_STORAGE_KEY = "mfe_hub_order_v1";

// Balanced default order across the 4 masonry columns (Col 0 has Intro, Col 3 has EmbedCodeCard)
const DEFAULT_ORDER = [
	"wally",
	"perretex",
	"recetaspati",
	"clevergy-game",
	"analytics",
	"alejandro-3d",
	"clevergy-cards",
	"shrek",
	"github-activity",
];

function getDefaultOrder(): string[] {
	const allIds = MICROFRONTENDS.map((m) => m.id);
	const ordered = DEFAULT_ORDER.filter((id) => allIds.includes(id));
	for (const id of allIds) {
		if (!ordered.includes(id)) ordered.push(id);
	}
	return ordered;
}

function loadSavedOrder(): string[] {
	const fallback = getDefaultOrder();
	try {
		const raw = window.localStorage.getItem(ORDER_STORAGE_KEY);
		if (!raw) return fallback;
		const parsed = JSON.parse(raw);
		if (!Array.isArray(parsed)) return fallback;
		const validIds = new Set(fallback);
		const cleaned = parsed.filter(
			(id): id is string => typeof id === "string" && validIds.has(id),
		);
		for (const id of fallback) {
			if (!cleaned.includes(id)) cleaned.push(id);
		}
		return cleaned;
	} catch {
		return fallback;
	}
}

export function App() {
	const [paramsByMfe, setParamsByMfe] = useState<Record<string, MfeParams>>({});
	const [order, setOrder] = useState<string[]>(() => loadSavedOrder());
	const [draggingId, setDraggingId] = useState<string | null>(null);
	const [dragOverId, setDragOverId] = useState<string | null>(null);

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

	useEffect(() => {
		try {
			window.localStorage.setItem(ORDER_STORAGE_KEY, JSON.stringify(order));
		} catch {
			// ignore storage errors
		}
	}, [order]);

	const isLight = theme === "light";
	const defaultOrder = useMemo(() => getDefaultOrder(), []);
	const isCustomOrder = useMemo(
		() => order.some((id, idx) => defaultOrder[idx] !== id),
		[order, defaultOrder],
	);

	function handleChangeParams(mfeName: string, nextParams: MfeParams) {
		setParamsByMfe((prev) => ({
			...prev,
			[mfeName]: nextParams,
		}));
	}

	function handleDrop(targetId: string) {
		if (!draggingId || draggingId === targetId) {
			setDraggingId(null);
			setDragOverId(null);
			return;
		}
		setOrder((prev) => {
			const next = [...prev];
			const fromIdx = next.indexOf(draggingId);
			const toIdx = next.indexOf(targetId);
			if (fromIdx === -1 || toIdx === -1) return prev;
			// Swap positions cleanly so columns stay balanced and intuitive
			[next[fromIdx], next[toIdx]] = [next[toIdx], next[fromIdx]];
			return next;
		});
		setDraggingId(null);
		setDragOverId(null);
	}

	function handleDragEnd() {
		setDraggingId(null);
		setDragOverId(null);
	}

	const byId = useMemo(
		() => new Map(MICROFRONTENDS.map((m) => [m.id, m])),
		[],
	);

	const orderedItems = useMemo(
		() =>
			order
				.map((id) => byId.get(id))
				.filter((m): m is MicrofrontendItem => Boolean(m)),
		[order, byId],
	);

	// Distribute across the 4 masonry columns
	const columns: MicrofrontendItem[][] = [[], [], [], []];
	orderedItems.forEach((item, idx) => {
		columns[idx % 4].push(item);
	});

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
								{isCustomOrder && (
									<button
										type="button"
										onClick={() => setOrder(defaultOrder)}
										aria-label="Restablecer orden original"
										title="Restablecer orden"
										className={`inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full transition-colors ${
											isLight
												? "bg-zinc-100 text-zinc-600 hover:bg-zinc-200 hover:text-zinc-950"
												: "bg-white/10 text-white/70 hover:bg-white/20 hover:text-white"
										}`}
									>
										<RotateCcw className="h-3.5 w-3.5" />
									</button>
								)}
								<button
									type="button"
									onClick={() => setTheme(isLight ? "dark" : "light")}
									aria-label={
										isLight ? "Cambiar a modo oscuro" : "Cambiar a modo claro"
									}
									title={isLight ? "Modo oscuro" : "Modo claro"}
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
							Microfrontends interactivos de mis proyectos más divertidos.
						</p>
					</GalleryCard>

					{columns[0].map((item) => (
						<SortableMfeCard
							key={item.id}
							item={item}
							baseUrl={ROUTER_BASE_URL}
							params={paramsByMfe[item.mfeName]}
							theme={theme}
							isDragging={draggingId === item.id}
							isDragOver={dragOverId === item.id}
							onDragStart={setDraggingId}
							onDragOver={setDragOverId}
							onDrop={handleDrop}
							onDragEnd={handleDragEnd}
						/>
					))}
				</div>

				{/* Column 1 */}
				<div className="flex flex-col gap-5">
					{columns[1].map((item) => (
						<SortableMfeCard
							key={item.id}
							item={item}
							baseUrl={ROUTER_BASE_URL}
							params={paramsByMfe[item.mfeName]}
							theme={theme}
							isDragging={draggingId === item.id}
							isDragOver={dragOverId === item.id}
							onDragStart={setDraggingId}
							onDragOver={setDragOverId}
							onDrop={handleDrop}
							onDragEnd={handleDragEnd}
						/>
					))}
				</div>

				{/* Column 2 */}
				<div className="flex flex-col gap-5">
					{columns[2].map((item) => (
						<SortableMfeCard
							key={item.id}
							item={item}
							baseUrl={ROUTER_BASE_URL}
							params={paramsByMfe[item.mfeName]}
							theme={theme}
							isDragging={draggingId === item.id}
							isDragOver={dragOverId === item.id}
							onDragStart={setDraggingId}
							onDragOver={setDragOverId}
							onDrop={handleDrop}
							onDragEnd={handleDragEnd}
						/>
					))}
				</div>

				{/* Column 3: Interactive Playground & Embed + MFEs */}
				<div className="flex flex-col gap-5">
					<EmbedCodeCard
						paramsByMfe={paramsByMfe}
						onChangeParams={handleChangeParams}
						theme={theme}
					/>
					{columns[3].map((item) => (
						<SortableMfeCard
							key={item.id}
							item={item}
							baseUrl={ROUTER_BASE_URL}
							params={paramsByMfe[item.mfeName]}
							theme={theme}
							isDragging={draggingId === item.id}
							isDragOver={dragOverId === item.id}
							onDragStart={setDraggingId}
							onDragOver={setDragOverId}
							onDrop={handleDrop}
							onDragEnd={handleDragEnd}
						/>
					))}
				</div>
			</div>
		</main>
	);
}
