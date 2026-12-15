import {
	BookOpen,
	ChevronLeft,
	ChevronRight,
	Minus,
	Plus,
	RotateCcw,
	X,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { cn } from "@/lib/utils";

const R2_BASE =
	"https://media.alerami.com/assets/proyectos/libro-de-wally/pages";
const TOTAL_PAGES = 24;

export interface WallyBookWidgetProps {
	embedded?: boolean;
	className?: string;
	initialPage?: number;
}

interface Spread {
	label: string;
	left: number | null;
	right: number | null;
}

function buildSpreads(totalPages: number): Spread[] {
	const spreads: Spread[] = [
		{ label: `Portada · 1 / ${totalPages}`, left: null, right: 1 },
	];
	for (let p = 2; p < totalPages; p += 2) {
		const right = p + 1 <= totalPages ? p + 1 : null;
		spreads.push({
			label: right
				? `Págs. ${p}–${right} / ${totalPages}`
				: `Pág. ${p} / ${totalPages}`,
			left: p,
			right,
		});
	}
	spreads.push({
		label: `Contraportada · ${totalPages} / ${totalPages}`,
		left: totalPages,
		right: null,
	});
	return spreads;
}

function pageUrl(page: number, hiRes = true): string {
	return `${R2_BASE}/page-${page}.${hiRes ? "opt-1600" : "opt-800"}.webp`;
}

function preload(url: string) {
	const img = new Image();
	img.src = url;
}

export function WallyBookWidget({
	embedded = false,
	className,
	initialPage,
}: WallyBookWidgetProps) {
	const spreads = useMemo(() => buildSpreads(TOTAL_PAGES), []);

	const initialSpreadIdx = useMemo(() => {
		if (!initialPage || initialPage <= 1) return 0;
		const idx = spreads.findIndex(
			(s) => s.left === initialPage || s.right === initialPage,
		);
		return idx >= 0 ? idx : 0;
	}, [initialPage, spreads]);

	const [isOpen, setIsOpen] = useState(false);
	const [spreadIdx, setSpreadIdx] = useState(initialSpreadIdx);
	const [flipDir, setFlipDir] = useState<"next" | "prev" | null>(null);
	const [zoom, setZoom] = useState(1);

	const dialogRef = useRef<HTMLDialogElement | null>(null);
	const currentSpread = spreads[spreadIdx] ?? spreads[0];

	const goNext = useCallback(() => {
		setSpreadIdx((prev) => {
			if (prev >= spreads.length - 1) return prev;
			setFlipDir("next");
			setZoom(1);
			return prev + 1;
		});
	}, [spreads.length]);

	const goPrev = useCallback(() => {
		setSpreadIdx((prev) => {
			if (prev <= 0) return prev;
			setFlipDir("prev");
			setZoom(1);
			return prev - 1;
		});
	}, []);

	// Sync native Top-Layer <dialog>
	useEffect(() => {
		const dialog = dialogRef.current;
		if (!dialog) return;
		if (isOpen && !dialog.open) {
			dialog.showModal();
		} else if (!isOpen && dialog.open) {
			dialog.close();
		}
	}, [isOpen]);

	// Keyboard arrows when book is open
	useEffect(() => {
		if (!isOpen) return;
		function onKeyDown(e: KeyboardEvent) {
			if (e.key === "ArrowRight") {
				e.preventDefault();
				goNext();
			} else if (e.key === "ArrowLeft") {
				e.preventDefault();
				goPrev();
			}
		}
		window.addEventListener("keydown", onKeyDown);
		return () => window.removeEventListener("keydown", onKeyDown);
	}, [isOpen, goNext, goPrev]);

	// Preload adjacent spreads when open
	useEffect(() => {
		if (!isOpen) return;
		const neighbors = [spreads[spreadIdx - 1], spreads[spreadIdx + 1]];
		for (const n of neighbors) {
			if (!n) continue;
			if (n.left) preload(pageUrl(n.left, true));
			if (n.right) preload(pageUrl(n.right, true));
		}
	}, [isOpen, spreadIdx, spreads]);

	return (
		<article
			className={cn(
				"group relative flex flex-1 flex-col overflow-hidden bg-[#141414] text-white select-none",
				embedded
					? "rounded-none"
					: "aspect-[4/5] max-w-[380px] rounded-[20px] border border-white/10",
				className,
			)}
			style={embedded ? { width: "100%", height: "100%" } : undefined}
		>
			{/* Tactile closed hardcover book preview */}
			<button
				type="button"
				onClick={() => setIsOpen(true)}
				aria-label="Abrir libro de Wally"
				className="relative flex flex-1 cursor-pointer items-center justify-center overflow-hidden p-5 pb-20"
				style={{
					background:
						"radial-gradient(circle at 50% 35%, #242424 0%, #111111 100%)",
				}}
			>
				<div
					className="relative h-full max-h-[275px] aspect-[3/4] overflow-hidden rounded-r-[10px] rounded-l-[3px] bg-white transition-transform duration-300 ease-out group-hover:-rotate-1 group-hover:scale-[1.03]"
					style={{
						boxShadow:
							"-6px 12px 28px rgba(0,0,0,0.65), 2px 0 0 rgba(255,255,255,0.22)",
					}}
				>
					<img
						src={pageUrl(1, false)}
						alt="Portada de ¿Dónde están los Clevergers?"
						className="h-full w-full object-cover"
					/>
					{/* Hardcover spine crease highlight on left edge */}
					<div
						className="pointer-events-none absolute inset-y-0 left-0 w-4"
						style={{
							background:
								"linear-gradient(to right, rgba(0,0,0,0.42) 0%, rgba(255,255,255,0.22) 32%, rgba(0,0,0,0.14) 55%, transparent 100%)",
						}}
					/>
				</div>
			</button>

			{/* Clean bottom gradient + title + Abrir libro button */}
			<div
				className="pointer-events-none absolute inset-x-0 bottom-0 h-32"
				style={{
					background:
						"linear-gradient(to top, rgba(17,17,17,0.98) 0%, rgba(17,17,17,0.75) 55%, rgba(17,17,17,0) 100%)",
				}}
			/>

			<div className="relative z-10 mt-auto flex items-end justify-between gap-3 p-5">
				<div className="min-w-0 space-y-0.5">
					<h2 className="truncate text-[17px] font-semibold tracking-[-0.3px] text-white leading-tight">
						Libro de Wally
					</h2>
					<p className="truncate text-[13px] text-white/60">
						24 páginas · Clevergers
					</p>
				</div>

				<button
					type="button"
					onClick={() => setIsOpen(true)}
					className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-full bg-white px-3.5 text-xs font-medium text-black transition-opacity duration-150 hover:opacity-90 active:scale-[0.97]"
				>
					<BookOpen className="h-3.5 w-3.5" />
					<span>Abrir</span>
				</button>
			</div>

			{/* Open Book Top-Layer <dialog> */}
			<dialog
				ref={dialogRef}
				onClose={() => {
					setIsOpen(false);
					setZoom(1);
				}}
				onClick={(e) => {
					if (e.target === dialogRef.current) setIsOpen(false);
				}}
				className="m-auto h-[min(92vh,820px)] w-[min(95vw,1120px)] max-w-none overflow-hidden rounded-[22px] bg-[#0e0e0e] p-0 text-white backdrop:bg-black/85 backdrop:backdrop-blur-md"
				style={{ border: "1px solid rgba(255,255,255,0.12)" }}
			>
				{isOpen && (
					<div className="flex h-full flex-col">
						{/* Top bar: status + zoom + close */}
						<div className="flex items-center justify-between gap-3 border-b border-white/10 px-5 py-3">
							<div className="flex items-center gap-2.5 min-w-0">
								<span className="truncate text-sm font-semibold text-white">
									¿Dónde están los Clevergers?
								</span>
								<span className="hidden rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] font-medium tabular-nums text-white/75 sm:inline-block">
									{currentSpread.label}
								</span>
							</div>

							<div className="flex items-center gap-1.5">
								<button
									type="button"
									onClick={() => setZoom((z) => Math.max(1, +(z - 0.5).toFixed(1)))}
									disabled={zoom <= 1}
									aria-label="Alejar"
									className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-white/10 text-white/80 transition hover:bg-white/20 disabled:opacity-35"
								>
									<Minus className="h-3.5 w-3.5" />
								</button>
								<span className="min-w-[42px] text-center text-xs font-medium tabular-nums text-white/70">
									{Math.round(zoom * 100)}%
								</span>
								<button
									type="button"
									onClick={() => setZoom((z) => Math.min(2.5, +(z + 0.5).toFixed(1)))}
									disabled={zoom >= 2.5}
									aria-label="Acercar"
									className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-white/10 text-white/80 transition hover:bg-white/20 disabled:opacity-35"
								>
									<Plus className="h-3.5 w-3.5" />
								</button>
								{zoom > 1 && (
									<button
										type="button"
										onClick={() => setZoom(1)}
										aria-label="Restablecer zoom"
										className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-white/10 text-white/80 transition hover:bg-white/20"
									>
										<RotateCcw className="h-3.5 w-3.5" />
									</button>
								)}
								<button
									type="button"
									onClick={() => setIsOpen(false)}
									aria-label="Cerrar libro"
									className="ml-1 inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-white/10 text-white/80 transition hover:bg-white/20 hover:text-white"
								>
									<X className="h-4 w-4" />
								</button>
							</div>
						</div>

						{/* Book stage */}
						<div className="relative flex flex-1 items-center justify-center overflow-auto bg-[#090909] p-4 sm:p-6">
							<div
								key={`${spreadIdx}-${flipDir ?? "init"}`}
								className={cn(
									"relative flex items-center justify-center transition-transform duration-200 origin-top",
									flipDir === "next" && "wally-flip-next",
									flipDir === "prev" && "wally-flip-prev",
								)}
								style={{
									transform: zoom > 1 ? `scale(${zoom})` : undefined,
								}}
							>
								<div
									className="relative flex items-stretch justify-center overflow-hidden rounded-[10px]"
									style={{
										boxShadow: "0 24px 60px rgba(0,0,0,0.8)",
									}}
								>
									{currentSpread.left && (
										<img
											src={pageUrl(currentSpread.left, true)}
											alt={`Página ${currentSpread.left}`}
											onClick={() => zoom === 1 && goPrev()}
											className={cn(
												"max-h-[calc(92vh-165px)] w-auto object-contain bg-white",
												currentSpread.right ? "max-w-[44vw]" : "max-w-[82vw]",
												zoom === 1 && spreadIdx > 0 && "cursor-pointer",
											)}
										/>
									)}
									{currentSpread.right && (
										<img
											src={pageUrl(currentSpread.right, true)}
											alt={`Página ${currentSpread.right}`}
											onClick={() => zoom === 1 && goNext()}
											className={cn(
												"max-h-[calc(92vh-165px)] w-auto object-contain bg-white",
												currentSpread.left ? "max-w-[44vw]" : "max-w-[82vw]",
												zoom === 1 &&
													spreadIdx < spreads.length - 1 &&
													"cursor-pointer",
											)}
										/>
									)}

									{/* Realistic center gutter shadow when viewing a double spread */}
									{currentSpread.left && currentSpread.right && (
										<div
											className="pointer-events-none absolute inset-y-0 left-1/2 w-10 -translate-x-1/2"
											style={{
												background:
													"linear-gradient(to right, transparent 0%, rgba(0,0,0,0.28) 46%, rgba(0,0,0,0.48) 50%, rgba(0,0,0,0.22) 54%, transparent 100%)",
											}}
										/>
									)}
								</div>
							</div>
						</div>

						{/* Bottom navigation bar */}
						<div className="flex items-center justify-between gap-3 border-t border-white/10 px-5 py-3">
							<button
								type="button"
								disabled={spreadIdx === 0}
								onClick={goPrev}
								className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full bg-white/10 px-4 text-xs font-medium text-white transition hover:bg-white/20 disabled:cursor-not-allowed disabled:opacity-35"
							>
								<ChevronLeft className="h-4 w-4" />
								<span>Anterior</span>
							</button>

							<span className="text-xs font-medium tabular-nums text-white/55">
								{currentSpread.label}
							</span>

							<button
								type="button"
								disabled={spreadIdx >= spreads.length - 1}
								onClick={goNext}
								className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full bg-white px-4 text-xs font-medium text-black transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-35"
							>
								<span>Siguiente</span>
								<ChevronRight className="h-4 w-4" />
							</button>
						</div>
					</div>
				)}
			</dialog>
		</article>
	);
}
