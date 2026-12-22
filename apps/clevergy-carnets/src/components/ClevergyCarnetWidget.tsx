import { Maximize2, RefreshCw, RotateCw, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

const R2_BASE =
	"https://media.alerami.com/assets/proyectos/clevergy-carnets";
const CATALOG_URL = `${R2_BASE}/catalog.json`;

interface CarnetItem {
	slug: string;
	name: string;
}

const DEFAULT_CARNETS: CarnetItem[] = [
	{ slug: "alejandro-r", name: "Alejandro R." },
	{ slug: "alex", name: "Alex" },
	{ slug: "alvaro-merino", name: "Álvaro Merino" },
	{ slug: "alvaro-p", name: "Álvaro P." },
	{ slug: "ana", name: "Ana" },
	{ slug: "beltran", name: "Beltrán" },
	{ slug: "bruno", name: "Bruno" },
	{ slug: "gonzalo", name: "Gonzalo" },
	{ slug: "javi", name: "Javi" },
	{ slug: "jesus-luque", name: "Jesús Luque" },
	{ slug: "joseluis", name: "José Luis" },
	{ slug: "josu", name: "Josu" },
	{ slug: "juan", name: "Juan" },
	{ slug: "maca-tannus", name: "Maca Tannus" },
	{ slug: "manu", name: "Manu" },
	{ slug: "pablo", name: "Pablo" },
	{ slug: "paloma", name: "Paloma" },
	{ slug: "silvia", name: "Silvia" },
	{ slug: "yair", name: "Yair" },
];

function carnetUrls(slug: string) {
	return {
		front: `${R2_BASE}/${slug}-front.webp`,
		back: `${R2_BASE}/${slug}-back.webp`,
	};
}

function preload(src: string): Promise<void> {
	return new Promise((resolve) => {
		const img = new Image();
		img.onload = () => resolve();
		img.onerror = () => resolve();
		img.src = src;
	});
}

export interface ClevergyCarnetWidgetProps {
	embedded?: boolean;
	className?: string;
	person?: string;
	lang?: string;
}

export function ClevergyCarnetWidget({
	embedded = false,
	className,
	person,
	lang,
}: ClevergyCarnetWidgetProps) {
	const isEn = lang?.toLowerCase().startsWith("en");
	const [catalog, setCatalog] = useState<CarnetItem[]>(DEFAULT_CARNETS);
	const [currentSlug, setCurrentSlug] = useState<string>(() => {
		if (person) return person.trim().toLowerCase();
		return "alejandro-r";
	});
	const [flipped, setFlipped] = useState(false);
	const [switching, setSwitching] = useState(false);
	const [modalOpen, setModalOpen] = useState(false);
	const [tilt, setTilt] = useState({
		rx: 0,
		ry: 0,
		gx: 50,
		gy: 50,
		active: false,
	});
	const dialogRef = useRef<HTMLDialogElement | null>(null);

	useEffect(() => {
		let cancelled = false;
		fetch(CATALOG_URL)
			.then((r) => (r.ok ? r.json() : null))
			.then(
				(data: { carnets?: Array<{ slug?: string; name?: string }> } | null) => {
					if (cancelled || !data?.carnets?.length) return;
					const items = data.carnets
						.filter((c): c is CarnetItem => Boolean(c.slug && c.name))
						.map((c) => ({ slug: c.slug, name: c.name }));
					if (items.length > 0) setCatalog(items);
				},
			)
			.catch(() => {
				// fallback to built-in list
			});
		return () => {
			cancelled = true;
		};
	}, []);

	useEffect(() => {
		if (person) {
			setCurrentSlug(person.trim().toLowerCase());
			setFlipped(false);
		}
	}, [person]);

	useEffect(() => {
		const dialog = dialogRef.current;
		if (!dialog) return;
		if (modalOpen && !dialog.open) dialog.showModal();
		else if (!modalOpen && dialog.open) dialog.close();
	}, [modalOpen]);

	const currentItem =
		catalog.find((c) => c.slug === currentSlug) ?? catalog[0];
	const urls = carnetUrls(currentItem.slug);

	useEffect(() => {
		void preload(urls.back);
	}, [urls.back]);

	const pickRandom = useCallback(async () => {
		if (switching || catalog.length <= 1) return;
		setSwitching(true);
		const candidates = catalog.filter((c) => c.slug !== currentItem.slug);
		const pool = candidates.length > 0 ? candidates : catalog;
		const next = pool[Math.floor(Math.random() * pool.length)];
		const nextUrls = carnetUrls(next.slug);
		await preload(nextUrls.front);
		void preload(nextUrls.back);
		setFlipped(false);
		setCurrentSlug(next.slug);
		setSwitching(false);
	}, [catalog, currentItem.slug, switching]);

	function handleMouseMove(e: React.MouseEvent<HTMLDivElement>) {
		const rect = e.currentTarget.getBoundingClientRect();
		const px = (e.clientX - rect.left) / rect.width;
		const py = (e.clientY - rect.top) / rect.height;
		setTilt({
			rx: (0.5 - py) * 12,
			ry: (px - 0.5) * 14,
			gx: px * 100,
			gy: py * 100,
			active: true,
		});
	}

	function handleMouseLeave() {
		setTilt({ rx: 0, ry: 0, gx: 50, gy: 50, active: false });
	}

	return (
		<article
			className={cn(
				"group relative flex flex-1 flex-col overflow-hidden select-none transition-colors duration-200",
				embedded
					? "rounded-none"
					: "aspect-[5/4] max-w-[420px] rounded-[20px] border border-white/10",
				className,
			)}
			style={{
				...(embedded ? { width: "100%", height: "100%" } : {}),
				backgroundColor: "var(--mfe-surface, #141414)",
				color: "var(--mfe-fg, #ffffff)",
			}}
		>
			{/* Landscape 3D interactive carnet stage (click to flip front/back) */}
			<div
				onMouseMove={handleMouseMove}
				onMouseLeave={handleMouseLeave}
				onClick={() => setFlipped((f) => !f)}
				role="button"
				tabIndex={0}
				aria-label={
					flipped
						? isEn
							? `Show front of ${currentItem.name}'s badge`
							: `Ver anverso del carnet de ${currentItem.name}`
						: isEn
							? `Flip ${currentItem.name}'s badge to see back`
							: `Girar carnet de ${currentItem.name} para ver reverso`
				}
				onKeyDown={(e) => {
					if (e.key === "Enter" || e.key === " ") {
						e.preventDefault();
						setFlipped((f) => !f);
					}
				}}
				className="relative flex flex-1 cursor-pointer items-center justify-center p-3.5 pb-14"
				style={{
					perspective: "1200px",
					background:
						"var(--mfe-surface-stage, radial-gradient(circle at 50% 45%, #242424 0%, #101010 100%))",
				}}
			>
				<div
					className={cn(
						"relative w-full aspect-[16/10] max-h-full transition-all duration-200 ease-out",
						switching && "scale-95 opacity-60",
					)}
					style={{
						transform: `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg) scale(${tilt.active && !switching ? 1.02 : 1})`,
						transformStyle: "preserve-3d",
					}}
				>
					<div
						className="relative h-full w-full"
						style={{
							transform: flipped ? "rotateY(180deg)" : "rotateY(0deg)",
							transformStyle: "preserve-3d",
							transition: "transform 0.65s cubic-bezier(0.22, 1, 0.36, 1)",
						}}
					>
						{/* Front face */}
						<div
							className="absolute inset-0 overflow-hidden rounded-[12px]"
							style={{
								backfaceVisibility: "hidden",
								WebkitBackfaceVisibility: "hidden",
								boxShadow: "var(--mfe-shadow, 0 16px 32px rgba(0,0,0,0.65))",
							}}
						>
							<img
								src={urls.front}
								alt={`Carnet Clevergy de ${currentItem.name} - Anverso`}
								className="h-full w-full object-cover"
							/>
							<div
								className="pointer-events-none absolute inset-0 transition-opacity duration-200"
								style={{
									opacity: tilt.active ? 0.35 : 0,
									background: `radial-gradient(circle at ${tilt.gx}% ${tilt.gy}%, rgba(255,255,255,0.55) 0%, rgba(255,255,255,0.08) 45%, transparent 72%)`,
									mixBlendMode: "overlay",
								}}
							/>
						</div>

						{/* Back face */}
						<div
							className="absolute inset-0 overflow-hidden rounded-[12px]"
							style={{
								backfaceVisibility: "hidden",
								WebkitBackfaceVisibility: "hidden",
								transform: "rotateY(180deg)",
								boxShadow: "var(--mfe-shadow, 0 16px 32px rgba(0,0,0,0.65))",
							}}
						>
							<img
								src={urls.back}
								alt={`Carnet Clevergy de ${currentItem.name} - Reverso`}
								className="h-full w-full object-cover"
							/>
							<div
								className="pointer-events-none absolute inset-0 transition-opacity duration-200"
								style={{
									opacity: tilt.active ? 0.35 : 0,
									background: `radial-gradient(circle at ${100 - tilt.gx}% ${tilt.gy}%, rgba(255,255,255,0.55) 0%, rgba(255,255,255,0.08) 45%, transparent 72%)`,
									mixBlendMode: "overlay",
								}}
							/>
						</div>
					</div>
				</div>
			</div>

			{/* Bottom bar: Name + Expand + Otro */}
			<div className="pointer-events-none absolute inset-x-4 bottom-3.5 z-20 flex items-center justify-between gap-2">
				<span
					className="truncate text-[13px] font-semibold tracking-tight"
					style={{ color: "var(--mfe-fg, #ffffff)" }}
				>
					{currentItem.name}
				</span>

				<div className="pointer-events-auto flex shrink-0 items-center gap-1.5">
					<button
						type="button"
						onClick={() => setModalOpen(true)}
						aria-label={isEn ? "Expand badge" : "Ampliar carnet"}
						title={isEn ? "Expand" : "Ver en grande"}
						className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full backdrop-blur-md transition hover:opacity-85 active:scale-[0.95]"
						style={{
							backgroundColor:
								"var(--mfe-surface-subtle, rgba(255,255,255,0.1))",
							color: "var(--mfe-fg, #ffffff)",
						}}
					>
						<Maximize2 className="h-3.5 w-3.5" />
					</button>
					<button
						type="button"
						disabled={switching}
						onClick={() => void pickRandom()}
						aria-label={isEn ? "Show another random badge" : "Ver otro carnet aleatorio"}
						className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full px-3 text-xs font-medium transition-opacity duration-150 hover:opacity-90 active:scale-[0.97] disabled:cursor-wait disabled:opacity-65"
						style={{
							backgroundColor: "var(--mfe-btn-bg, #ffffff)",
							color: "var(--mfe-btn-fg, #000000)",
						}}
					>
						<RefreshCw
							className={cn(
								"h-3.5 w-3.5 transition-transform duration-300",
								switching && "animate-spin",
							)}
						/>
						<span>{switching ? "..." : isEn ? "Next" : "Otro"}</span>
					</button>
				</div>
			</div>

			{/* Full-size Top-Layer <dialog> to inspect QR & details and flip in HD */}
			<dialog
				ref={dialogRef}
				onClose={() => setModalOpen(false)}
				onClick={(e) => {
					if (e.target === dialogRef.current) setModalOpen(false);
				}}
				className="m-auto w-[min(94vw,860px)] max-w-none overflow-hidden rounded-[22px] p-5 backdrop:bg-black/85 backdrop:backdrop-blur-md"
				style={{
					backgroundColor: "var(--mfe-surface, #141414)",
					color: "var(--mfe-fg, #ffffff)",
					border: "1px solid var(--mfe-border, rgba(255,255,255,0.12))",
				}}
			>
				{modalOpen && (
					<div className="flex flex-col gap-4">
						<div className="flex items-center justify-between gap-3">
							<span className="text-sm font-semibold">
								{currentItem.name} · {flipped ? (isEn ? "Back" : "Reverso") : isEn ? "Front" : "Anverso"}
							</span>
							<div className="flex items-center gap-1.5">
								<button
									type="button"
									onClick={() => setFlipped((f) => !f)}
									className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full px-3 text-xs font-medium transition hover:opacity-85"
									style={{
										backgroundColor:
											"var(--mfe-surface-subtle, rgba(255,255,255,0.1))",
										color: "var(--mfe-fg, #ffffff)",
									}}
								>
									<RotateCw className="h-3.5 w-3.5" />
									<span>{isEn ? "Flip" : "Girar"}</span>
								</button>
								<button
									type="button"
									onClick={() => void pickRandom()}
									className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full px-3 text-xs font-medium transition hover:opacity-90"
									style={{
										backgroundColor: "var(--mfe-btn-bg, #ffffff)",
										color: "var(--mfe-btn-fg, #000000)",
									}}
								>
									<RefreshCw className="h-3.5 w-3.5" />
									<span>{isEn ? "Next" : "Otro"}</span>
								</button>
								<button
									type="button"
									onClick={() => setModalOpen(false)}
									aria-label={isEn ? "Close" : "Cerrar"}
									className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full transition hover:opacity-85"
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

						<div
							onClick={() => setFlipped((f) => !f)}
							className="relative w-full aspect-[16/10] cursor-pointer"
							style={{ perspective: "1400px" }}
						>
							<div
								className="relative h-full w-full"
								style={{
									transform: flipped ? "rotateY(180deg)" : "rotateY(0deg)",
									transformStyle: "preserve-3d",
									transition: "transform 0.65s cubic-bezier(0.22, 1, 0.36, 1)",
								}}
							>
								<img
									src={urls.front}
									alt={`Carnet de ${currentItem.name} - Anverso`}
									className="absolute inset-0 h-full w-full rounded-[14px] object-cover"
									style={{
										backfaceVisibility: "hidden",
										WebkitBackfaceVisibility: "hidden",
									}}
								/>
								<img
									src={urls.back}
									alt={`Carnet de ${currentItem.name} - Reverso`}
									className="absolute inset-0 h-full w-full rounded-[14px] object-cover"
									style={{
										backfaceVisibility: "hidden",
										WebkitBackfaceVisibility: "hidden",
										transform: "rotateY(180deg)",
									}}
								/>
							</div>
						</div>
					</div>
				)}
			</dialog>
		</article>
	);
}
