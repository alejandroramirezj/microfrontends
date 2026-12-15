import { RotateCw, Shuffle } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { cn } from "@/lib/utils";

const CARDS_BASE =
	"https://media.alerami.com/assets/proyectos/clevergy-cards/cards";
const CATALOG_URL =
	"https://media.alerami.com/assets/proyectos/clevergy-cards/catalog.json";

const ALL_CARDS = [
	"Mrbug",
	"Alejandro-mosca",
	"Clevergito",
	"Microjuan",
	"Alejandro-y-juan-duo-rocoso",
	"Alex-doctorado",
	"Alex-soldier",
	"Alvaro-beltran-podcasters",
	"Alvaro-kwh",
	"Alvaro-lucky",
	"Alvaro-neutrinos",
	"Alvaro-supercalculo",
	"Ana-hexagonal",
	"Ana-peonzas",
	"Ana-runner",
	"Ana-superhexagon",
	"Beltran-surfer",
	"Bruna-garcia",
	"Bruno-garcia-chof",
	"Clevergy-runners",
	"Clevergy-team",
	"Eder-crack",
	"Eder-rider",
	"Gonzalo-brocoli",
	"Gonzalo-foden",
	"Javi-comander",
	"Javi-marx",
	"Jesus-cruzcampo",
	"Jonan-burguerclub",
	"Jonan-camara",
	"Joseluis-tazas",
	"Juanetox",
	"Luiso-rana",
	"Luiso-rock",
	"Maca-multitasking",
	"Maca-player",
	"Manu-father",
	"Pablo-alejandro",
	"Pablo-y-Mar",
	"Paloma-alpiste",
	"Paloma-original",
	"Panetone_josu",
	"Pau-ftp",
	"Pau-jobs",
	"Shavales",
	"Silvia-finanzas",
	"Sistema-solar",
	"Superjosu",
	"Yisus-emocionado",
	"beltran-claudia",
] as const;

function cardUrls(slug: string) {
	return {
		front: `${CARDS_BASE}/${slug}-front.webp`,
		back: `${CARDS_BASE}/${slug}-back.webp`,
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

export interface ClevergyCardWidgetProps {
	embedded?: boolean;
	className?: string;
	card?: string;
	frontSrc?: string;
	backSrc?: string;
	title?: string;
}

export function ClevergyCardWidget({
	embedded = false,
	className,
	card,
	frontSrc,
	backSrc,
	title,
}: ClevergyCardWidgetProps) {
	const [catalogSlugs, setCatalogSlugs] = useState<string[]>([...ALL_CARDS]);
	const [currentSlug, setCurrentSlug] = useState<string>(
		() =>
			card ||
			ALL_CARDS[Math.floor(Math.random() * ALL_CARDS.length)],
	);
	const [flipped, setFlipped] = useState(false);
	const [switching, setSwitching] = useState(false);
	const [tilt, setTilt] = useState({
		rx: 0,
		ry: 0,
		gx: 50,
		gy: 50,
		active: false,
	});

	// Refresh catalog dynamically from R2 so new cards added to catalog.json appear automatically
	useEffect(() => {
		let cancelled = false;
		fetch(CATALOG_URL)
			.then((r) => (r.ok ? r.json() : null))
			.then((data: { cards?: Array<{ slug?: string }> } | null) => {
				if (cancelled || !data?.cards?.length) return;
				const slugs = data.cards
					.map((c) => c.slug)
					.filter((s): s is string => Boolean(s));
				if (slugs.length > 0) setCatalogSlugs(slugs);
			})
			.catch(() => {
				// fallback to built-in 50-card list
			});
		return () => {
			cancelled = true;
		};
	}, []);

	useEffect(() => {
		if (card) {
			setCurrentSlug(card);
			setFlipped(false);
		}
	}, [card]);

	const urls = cardUrls(currentSlug);
	const activeFront = frontSrc || urls.front;
	const activeBack = backSrc || urls.back;
	const activeTitle = title || currentSlug.replace(/[-_]/g, " ");

	// Preload back face of current card so flipping is instant
	useEffect(() => {
		void preload(activeBack);
	}, [activeBack]);

	const pickRandomCard = useCallback(async () => {
		if (switching) return;
		setSwitching(true);
		const candidates = catalogSlugs.filter((c) => c !== currentSlug);
		const pool = candidates.length > 0 ? candidates : catalogSlugs;
		const next = pool[Math.floor(Math.random() * pool.length)];
		const nextUrls = cardUrls(next);
		await preload(nextUrls.front);
		void preload(nextUrls.back);
		setFlipped(false);
		setCurrentSlug(next);
		setSwitching(false);
	}, [catalogSlugs, currentSlug, switching]);

	function handleMouseMove(e: React.MouseEvent<HTMLDivElement>) {
		const rect = e.currentTarget.getBoundingClientRect();
		const px = (e.clientX - rect.left) / rect.width;
		const py = (e.clientY - rect.top) / rect.height;
		setTilt({
			rx: (0.5 - py) * 14,
			ry: (px - 0.5) * 16,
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
				"group relative flex flex-1 flex-col overflow-hidden bg-[#141414] text-white select-none",
				embedded
					? "rounded-none"
					: "aspect-[4/5] max-w-[380px] rounded-[20px] border border-white/10",
				className,
			)}
			style={embedded ? { width: "100%", height: "100%" } : undefined}
		>
			{/* Full-size 3D Interactive Stage */}
			<div
				onMouseMove={handleMouseMove}
				onMouseLeave={handleMouseLeave}
				onClick={() => setFlipped((f) => !f)}
				role="button"
				tabIndex={0}
				aria-label={
					flipped ? "Ver cara frontal" : "Girar cromo para ver reverso"
				}
				onKeyDown={(e) => {
					if (e.key === "Enter" || e.key === " ") {
						e.preventDefault();
						setFlipped((f) => !f);
					}
				}}
				className="relative flex flex-1 cursor-pointer items-center justify-center p-3"
				style={{
					perspective: "1100px",
					background:
						"radial-gradient(circle at 50% 45%, #242424 0%, #101010 100%)",
				}}
			>
				<div
					className={cn(
						"relative h-full aspect-[5/7] max-w-full transition-all duration-200 ease-out",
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
							className="absolute inset-0 overflow-hidden rounded-[14px] bg-neutral-900"
							style={{
								backfaceVisibility: "hidden",
								WebkitBackfaceVisibility: "hidden",
								boxShadow: "0 16px 32px rgba(0,0,0,0.65)",
							}}
						>
							<img
								src={activeFront}
								alt={`${activeTitle} - Anverso`}
								className="h-full w-full object-cover"
							/>
							<div
								className="pointer-events-none absolute inset-0 transition-opacity duration-200"
								style={{
									opacity: tilt.active ? 0.45 : 0,
									background: `radial-gradient(circle at ${tilt.gx}% ${tilt.gy}%, rgba(255,255,255,0.55) 0%, rgba(255,255,255,0.08) 45%, transparent 72%)`,
									mixBlendMode: "overlay",
								}}
							/>
						</div>

						{/* Back face */}
						<div
							className="absolute inset-0 overflow-hidden rounded-[14px] bg-neutral-900"
							style={{
								backfaceVisibility: "hidden",
								WebkitBackfaceVisibility: "hidden",
								transform: "rotateY(180deg)",
								boxShadow: "0 16px 32px rgba(0,0,0,0.65)",
							}}
						>
							<img
								src={activeBack}
								alt={`${activeTitle} - Reverso`}
								className="h-full w-full object-cover"
							/>
							<div
								className="pointer-events-none absolute inset-0 transition-opacity duration-200"
								style={{
									opacity: tilt.active ? 0.45 : 0,
									background: `radial-gradient(circle at ${100 - tilt.gx}% ${tilt.gy}%, rgba(255,255,255,0.55) 0%, rgba(255,255,255,0.08) 45%, transparent 72%)`,
									mixBlendMode: "overlay",
								}}
							/>
						</div>
					</div>
				</div>
			</div>

			{/* Centered floating mini-dock: Girar + Otro aleatorio */}
			<div
				className="absolute bottom-3.5 left-1/2 z-20 inline-flex -translate-x-1/2 items-center gap-1 rounded-full bg-black/70 p-1 backdrop-blur-md"
				style={{ border: "1px solid rgba(255,255,255,0.16)" }}
			>
				<button
					type="button"
					onClick={() => setFlipped((f) => !f)}
					aria-label={flipped ? "Ver anverso" : "Girar cromo"}
					className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full px-3 text-xs font-medium text-white/90 transition hover:bg-white/15 hover:text-white active:scale-[0.96]"
				>
					<RotateCw
						className={cn(
							"h-3.5 w-3.5 transition-transform duration-500",
							flipped && "rotate-180",
						)}
					/>
					<span>Girar</span>
				</button>

				{!frontSrc && (
					<button
						type="button"
						disabled={switching}
						onClick={() => void pickRandomCard()}
						aria-label="Ver otro cromo aleatorio"
						className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full bg-white px-3 text-xs font-medium text-black transition-opacity hover:opacity-90 active:scale-[0.96] disabled:cursor-wait disabled:opacity-65"
					>
						<Shuffle
							className={cn(
								"h-3.5 w-3.5",
								switching && "animate-spin",
							)}
						/>
						<span>Otro</span>
					</button>
				)}
			</div>
		</article>
	);
}
