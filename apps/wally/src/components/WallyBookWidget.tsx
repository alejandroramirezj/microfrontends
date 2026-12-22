import {
	ChevronLeft,
	ChevronRight,
	Maximize2,
	Minus,
	Plus,
	RotateCcw,
	Search,
	X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import {
	TOTAL_PAGES,
	TOTAL_SHEETS,
	WallyBook3D,
} from "@/three/WallyBook3D";

const R2_BASE =
	"https://media.alerami.com/assets/proyectos/libro-de-wally/pages";
const LOUPE_SIZE = 192;
const PAGE_ASPECT = 1.52 / 2.0;

export interface WallyBookWidgetProps {
	embedded?: boolean;
	className?: string;
	initialPage?: number;
	lang?: string;
}

function pageToSpread(page: number): number {
	const clamped = Math.max(1, Math.min(TOTAL_PAGES, page));
	if (clamped === 1) return 0;
	if (clamped === TOTAL_PAGES) return TOTAL_SHEETS;
	return Math.floor(clamped / 2);
}

function formatSpreadShort(spread: number): string {
	if (spread === 0) return `1/${TOTAL_PAGES}`;
	if (spread === TOTAL_SHEETS) return `${TOTAL_PAGES}/${TOTAL_PAGES}`;
	const left = spread * 2;
	const right = left + 1;
	return `${left}–${right}/${TOTAL_PAGES}`;
}

function formatSpreadFull(spread: number, isEn: boolean): string {
	if (spread === 0) return `${isEn ? "Cover" : "Portada"} · 1 / ${TOTAL_PAGES}`;
	if (spread === TOTAL_SHEETS)
		return `${isEn ? "Back cover" : "Contraportada"} · ${TOTAL_PAGES} / ${TOTAL_PAGES}`;
	const left = spread * 2;
	const right = left + 1;
	return `${isEn ? "Pages" : "Págs."} ${left}–${right} / ${TOTAL_PAGES}`;
}

export function WallyBookWidget({
	embedded = false,
	className,
	initialPage = 1,
	lang,
}: WallyBookWidgetProps) {
	const isEn = Boolean(lang?.toLowerCase().startsWith("en"));
	const [spread, setSpread] = useState(() => pageToSpread(initialPage));
	const [modalOpen, setModalOpen] = useState(false);
	const [modalSpread, setModalSpread] = useState(() =>
		pageToSpread(initialPage),
	);
	const [zoom, setZoom] = useState(1);
	const [loupeActive, setLoupeActive] = useState(false);
	const [loupeMag, setLoupeMag] = useState(2.8);
	const [loupePos, setLoupePos] = useState<{
		x: number;
		y: number;
		page: number;
		u: number;
		v: number;
		isTouch: boolean;
	} | null>(null);

	const inlineStageRef = useRef<HTMLDivElement | null>(null);
	const inlineBookRef = useRef<WallyBook3D | null>(null);
	const modalStageRef = useRef<HTMLDivElement | null>(null);
	const modalBookRef = useRef<WallyBook3D | null>(null);
	const dialogRef = useRef<HTMLDialogElement | null>(null);

	// Mount inline 3D hardcover book
	useEffect(() => {
		const el = inlineStageRef.current;
		if (!el) return;
		const book = new WallyBook3D({
			container: el,
			hiRes: false,
			initialSpread: pageToSpread(initialPage),
			interactiveOrbit: false,
			onSpreadChange: (s) => setSpread(s),
		});
		inlineBookRef.current = book;
		return () => {
			book.dispose();
			inlineBookRef.current = null;
		};
	}, [initialPage]);

	// Sync native Top-Layer <dialog>
	useEffect(() => {
		const dialog = dialogRef.current;
		if (!dialog) return;
		if (modalOpen && !dialog.open) {
			dialog.showModal();
		} else if (!modalOpen && dialog.open) {
			dialog.close();
		}
	}, [modalOpen]);

	// Mount HD 3D hardcover book inside modal when open
	useEffect(() => {
		if (!modalOpen) return;
		const el = modalStageRef.current;
		if (!el) return;
		const book = new WallyBook3D({
			container: el,
			hiRes: true,
			initialSpread: modalSpread,
			interactiveOrbit: true,
			onSpreadChange: (s) => setModalSpread(s),
		});
		modalBookRef.current = book;
		return () => {
			book.dispose();
			modalBookRef.current = null;
		};
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [modalOpen]);

	// Sync loupe mode with 3D book controller
	useEffect(() => {
		modalBookRef.current?.setLoupeMode(loupeActive);
		if (!loupeActive) setLoupePos(null);
	}, [loupeActive]);

	// Keyboard arrows & 'L' shortcut for Loupe inside modal
	useEffect(() => {
		if (!modalOpen) return;
		function onKeyDown(e: KeyboardEvent) {
			if (e.key === "ArrowRight") {
				e.preventDefault();
				modalBookRef.current?.next();
			} else if (e.key === "ArrowLeft") {
				e.preventDefault();
				modalBookRef.current?.prev();
			} else if (e.key === "l" || e.key === "L") {
				e.preventDefault();
				setLoupeActive((v) => !v);
			}
		}
		window.addEventListener("keydown", onKeyDown);
		return () => window.removeEventListener("keydown", onKeyDown);
	}, [modalOpen]);

	function openModal() {
		setModalSpread(spread);
		setZoom(1);
		setLoupeActive(false);
		setLoupePos(null);
		setModalOpen(true);
	}

	function closeModal() {
		setModalOpen(false);
		setZoom(1);
		setLoupeActive(false);
		setLoupePos(null);
		// Sync inline book to whichever spread the user reached in HD
		inlineBookRef.current?.setSpread(modalSpread);
	}

	function updateLoupeFromPointer(
		clientX: number,
		clientY: number,
		isTouch: boolean,
	) {
		const stage = modalStageRef.current;
		const book = modalBookRef.current;
		if (!loupeActive || !stage || !book) return;
		const hit = book.pickPageAtClientPoint(clientX, clientY);
		if (!hit) {
			setLoupePos(null);
			return;
		}
		const rect = stage.getBoundingClientRect();
		setLoupePos({
			x: clientX - rect.left,
			y: clientY - rect.top,
			page: hit.page,
			u: hit.u,
			v: hit.v,
			isTouch,
		});
	}

	function adjustZoom(delta: number) {
		setZoom((prev) => {
			const next = Math.max(1, Math.min(2.4, +(prev + delta).toFixed(1)));
			modalBookRef.current?.setZoom(next);
			return next;
		});
	}

	function resetModalView() {
		setZoom(1);
		modalBookRef.current?.resetView();
	}

	return (
		<article
			className={cn(
				"group relative flex flex-1 flex-col overflow-hidden select-none transition-colors duration-200",
				embedded
					? "rounded-none"
					: "aspect-[4/5] max-w-[380px] rounded-[20px] border border-white/10",
				className,
			)}
			style={{
				...(embedded ? { width: "100%", height: "100%" } : {}),
				backgroundColor: "var(--mfe-surface, #141414)",
				color: "var(--mfe-fg, #ffffff)",
			}}
		>
			{/* Live Three.js 3D Hardcover Book Stage */}
			<div
				ref={inlineStageRef}
				className="relative flex-1 w-full h-full cursor-grab active:cursor-grabbing"
				style={{
					background:
						"var(--mfe-surface-stage, radial-gradient(circle at 50% 45%, #242424 0%, #101010 100%))",
				}}
			/>

			{/* Minimal floating controls at bottom: 3D page-turn + expand to HD modal */}
			<div className="pointer-events-none absolute inset-x-3.5 bottom-3.5 z-20 flex items-center justify-between gap-2">
				<div
					className="pointer-events-auto inline-flex h-9 items-center gap-0.5 rounded-full bg-black/65 px-1 text-white backdrop-blur-md"
					style={{ border: "1px solid rgba(255,255,255,0.16)" }}
				>
					<button
						type="button"
						disabled={spread <= 0}
						onClick={() => inlineBookRef.current?.prev()}
						aria-label={isEn ? "Previous page" : "Página anterior"}
						className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-white/85 transition hover:bg-white/15 hover:text-white disabled:cursor-not-allowed disabled:opacity-30"
					>
						<ChevronLeft className="h-4 w-4" />
					</button>
					<span className="px-1.5 text-[11px] font-medium tabular-nums text-white/90">
						{formatSpreadShort(spread)}
					</span>
					<button
						type="button"
						disabled={spread >= TOTAL_SHEETS}
						onClick={() => inlineBookRef.current?.next()}
						aria-label={isEn ? "Next page" : "Página siguiente"}
						className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-white/85 transition hover:bg-white/15 hover:text-white disabled:cursor-not-allowed disabled:opacity-30"
					>
						<ChevronRight className="h-4 w-4" />
					</button>
				</div>

				<button
					type="button"
					onClick={openModal}
					aria-label={isEn ? "Open 3D book fullscreen" : "Abrir libro 3D en grande"}
					title={isEn ? "Expand (3D HD)" : "Abrir en grande (3D HD)"}
					className="pointer-events-auto inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full transition-opacity duration-150 hover:opacity-90 active:scale-[0.95]"
					style={{
						backgroundColor: "var(--mfe-btn-bg, #ffffff)",
						color: "var(--mfe-btn-fg, #000000)",
					}}
				>
					<Maximize2 className="h-3.5 w-3.5" />
				</button>
			</div>

			{/* Full-size HD 3D Book Top-Layer <dialog> */}
			<dialog
				ref={dialogRef}
				onClose={closeModal}
				onClick={(e) => {
					if (e.target === dialogRef.current) closeModal();
				}}
				className="m-auto h-[min(92vh,840px)] w-[min(95vw,1160px)] max-w-none overflow-hidden rounded-[22px] p-0 backdrop:bg-black/85 backdrop:backdrop-blur-md"
				style={{
					backgroundColor: "var(--mfe-surface, #101010)",
					color: "var(--mfe-fg, #ffffff)",
					border: "1px solid var(--mfe-border, rgba(255,255,255,0.12))",
				}}
			>
				{modalOpen && (
					<div className="flex h-full flex-col">
						{/* Top bar: status + zoom + reset camera + close */}
						<div
							className="flex items-center justify-between gap-3 px-5 py-3"
							style={{
								borderBottom:
									"1px solid var(--mfe-border, rgba(255,255,255,0.1))",
							}}
						>
							<span
								className="text-xs font-medium tabular-nums"
								style={{ color: "var(--mfe-fg-muted, rgba(255,255,255,0.75))" }}
							>
								{formatSpreadFull(modalSpread, isEn)} ·{" "}
								{loupeActive
									? isEn
										? `Loupe ${loupeMag.toFixed(1)}× (scroll to zoom)`
										: `Lupa ${loupeMag.toFixed(1)}× (rueda para ajustar)`
									: isEn
										? "Drag to orbit in 3D"
										: "Arrastra para rotar en 3D"}
							</span>

							<div className="flex items-center gap-1.5">
								<button
									type="button"
									onClick={() => setLoupeActive((v) => !v)}
									aria-label={
										loupeActive
											? isEn
												? "Disable loupe"
												: "Desactivar lupa"
											: isEn
												? "Enable loupe"
												: "Activar lupa"
									}
									title={isEn ? "Magnifying loupe (L key)" : "Lupa de búsqueda (tecla L)"}
									className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full px-3 text-xs font-medium transition hover:opacity-90"
									style={
										loupeActive
											? {
													backgroundColor: "var(--mfe-btn-bg, #ffffff)",
													color: "var(--mfe-btn-fg, #000000)",
												}
											: {
													backgroundColor:
														"var(--mfe-surface-subtle, rgba(255,255,255,0.1))",
													color: "var(--mfe-fg, #ffffff)",
												}
									}
								>
									<Search className="h-3.5 w-3.5" />
									<span>{isEn ? "Loupe" : "Lupa"}</span>
								</button>
								<button
									type="button"
									onClick={() => adjustZoom(-0.3)}
									disabled={zoom <= 1}
									aria-label="Alejar"
									className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full transition hover:opacity-85 disabled:opacity-35"
									style={{
										backgroundColor:
											"var(--mfe-surface-subtle, rgba(255,255,255,0.1))",
										color: "var(--mfe-fg, #ffffff)",
									}}
								>
									<Minus className="h-3.5 w-3.5" />
								</button>
								<span
									className="min-w-[42px] text-center text-xs font-medium tabular-nums"
									style={{
										color: "var(--mfe-fg-muted, rgba(255,255,255,0.7))",
									}}
								>
									{Math.round(zoom * 100)}%
								</span>
								<button
									type="button"
									onClick={() => adjustZoom(0.3)}
									disabled={zoom >= 2.4}
									aria-label="Acercar"
									className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full transition hover:opacity-85 disabled:opacity-35"
									style={{
										backgroundColor:
											"var(--mfe-surface-subtle, rgba(255,255,255,0.1))",
										color: "var(--mfe-fg, #ffffff)",
									}}
								>
									<Plus className="h-3.5 w-3.5" />
								</button>
								<button
									type="button"
									onClick={resetModalView}
									aria-label="Restablecer vista 3D"
									title="Restablecer vista 3D"
									className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full transition hover:opacity-85"
									style={{
										backgroundColor:
											"var(--mfe-surface-subtle, rgba(255,255,255,0.1))",
										color: "var(--mfe-fg, #ffffff)",
									}}
								>
									<RotateCcw className="h-3.5 w-3.5" />
								</button>
								<button
									type="button"
									onClick={closeModal}
									aria-label="Cerrar libro"
									className="ml-1 inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full transition hover:opacity-85"
									style={{
										backgroundColor:
											"var(--mfe-surface-subtle, rgba(255,255,255,0.1))",
										color: "var(--mfe-fg, #ffffff)",
									}}
								>
									<X className="h-4 w-4" />
								</button>
							</div>
						</div>

						{/* Full HD Three.js 3D Stage + Interactive Glass Magnifying Loupe */}
						<div
							ref={modalStageRef}
							onPointerMove={(e) =>
								updateLoupeFromPointer(
									e.clientX,
									e.clientY,
									e.pointerType === "touch",
								)
							}
							onPointerDown={(e) => {
								if (loupeActive) {
									updateLoupeFromPointer(
										e.clientX,
										e.clientY,
										e.pointerType === "touch",
									);
								}
							}}
							onPointerLeave={() => setLoupePos(null)}
							onWheel={(e) => {
								if (!loupeActive) return;
								e.preventDefault();
								setLoupeMag((m) =>
									Math.max(1.8, Math.min(4.5, +(m - e.deltaY * 0.002).toFixed(2))),
								);
							}}
							className={cn(
								"relative flex-1 w-full overflow-hidden",
								loupeActive
									? "cursor-none"
									: "cursor-grab active:cursor-grabbing",
							)}
							style={{
								background:
									"var(--mfe-surface-stage, radial-gradient(circle at 50% 45%, #202020 0%, #090909 100%))",
							}}
						>
							{loupeActive && loupePos && (() => {
								const magW = 480 * loupeMag;
								const magH = magW / PAGE_ASPECT;
								const imgX = loupePos.u;
								const imgY = 1 - loupePos.v;
								const bgX = LOUPE_SIZE / 2 - imgX * magW;
								const bgY = LOUPE_SIZE / 2 - imgY * magH;
								const offsetY = loupePos.isTouch ? -110 : 0;

								return (
									<div
										className="pointer-events-none absolute z-30 rounded-full"
										style={{
											width: `${LOUPE_SIZE}px`,
											height: `${LOUPE_SIZE}px`,
											left: `${loupePos.x - LOUPE_SIZE / 2}px`,
											top: `${loupePos.y - LOUPE_SIZE / 2 + offsetY}px`,
											backgroundImage: `url(${R2_BASE}/page-${loupePos.page}.opt-1600.webp)`,
											backgroundSize: `${magW}px ${magH}px`,
											backgroundPosition: `${bgX}px ${bgY}px`,
											backgroundRepeat: "no-repeat",
											backgroundColor: "#f5f1e6",
											border: "3px solid rgba(255,255,255,0.92)",
											boxShadow:
												"0 14px 36px rgba(0,0,0,0.45), inset 0 0 18px rgba(0,0,0,0.16)",
										}}
									>
										{/* Subtle glass sheen & precision center dot */}
										<div
											className="absolute inset-0 rounded-full"
											style={{
												background:
													"radial-gradient(circle at 30% 25%, rgba(255,255,255,0.28) 0%, transparent 55%)",
											}}
										/>
										<div className="absolute top-1/2 left-1/2 h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full border border-red-500/75 bg-red-500/20" />
									</div>
								);
							})()}
						</div>

						{/* Bottom navigation bar */}
						<div
							className="flex items-center justify-between gap-3 px-5 py-3"
							style={{
								borderTop:
									"1px solid var(--mfe-border, rgba(255,255,255,0.1))",
							}}
						>
							<button
								type="button"
								disabled={modalSpread <= 0}
								onClick={() => modalBookRef.current?.prev()}
								className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full px-4 text-xs font-medium transition hover:opacity-85 disabled:cursor-not-allowed disabled:opacity-35"
								style={{
									backgroundColor:
										"var(--mfe-surface-subtle, rgba(255,255,255,0.1))",
									color: "var(--mfe-fg, #ffffff)",
								}}
							>
								<ChevronLeft className="h-4 w-4" />
								<span>{isEn ? "Previous" : "Anterior"}</span>
							</button>

							<span
								className="text-xs font-medium tabular-nums"
								style={{ color: "var(--mfe-fg-muted, rgba(255,255,255,0.55))" }}
							>
								{formatSpreadFull(modalSpread, isEn)}
							</span>

							<button
								type="button"
								disabled={modalSpread >= TOTAL_SHEETS}
								onClick={() => modalBookRef.current?.next()}
								className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full px-4 text-xs font-medium transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-35"
								style={{
									backgroundColor: "var(--mfe-btn-bg, #ffffff)",
									color: "var(--mfe-btn-fg, #000000)",
								}}
							>
								<span>{isEn ? "Next" : "Siguiente"}</span>
								<ChevronRight className="h-4 w-4" />
							</button>
						</div>
					</div>
				)}
			</dialog>
		</article>
	);
}
