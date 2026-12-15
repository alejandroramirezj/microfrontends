import { ArrowUpRight, RotateCw } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";

const DEFAULT_FRONT =
	"https://media.alerami.com/assets/proyectos/clevergy-cards/cromo-frontal.opt-770.webp";
const DEFAULT_BACK =
	"https://media.alerami.com/assets/proyectos/clevergy-cards/cromo-reverso.opt-770.webp";

export interface ClevergyCardWidgetProps {
	embedded?: boolean;
	className?: string;
	frontSrc?: string;
	backSrc?: string;
	title?: string;
}

export function ClevergyCardWidget({
	embedded = false,
	className,
	frontSrc = DEFAULT_FRONT,
	backSrc = DEFAULT_BACK,
	title = "Mr Bug",
}: ClevergyCardWidgetProps) {
	const [flipped, setFlipped] = useState(false);
	const [tilt, setTilt] = useState({ rx: 0, ry: 0, gx: 50, gy: 50, active: false });

	function handleMouseMove(e: React.MouseEvent<HTMLDivElement>) {
		const rect = e.currentTarget.getBoundingClientRect();
		const px = (e.clientX - rect.left) / rect.width;
		const py = (e.clientY - rect.top) / rect.height;
		setTilt({
			rx: (0.5 - py) * 16,
			ry: (px - 0.5) * 18,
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
			{/* 3D Interactive Stage */}
			<div
				onMouseMove={handleMouseMove}
				onMouseLeave={handleMouseLeave}
				onClick={() => setFlipped((f) => !f)}
				role="button"
				tabIndex={0}
				aria-label={flipped ? "Ver cara frontal" : "Girar cromo para ver reverso"}
				onKeyDown={(e) => {
					if (e.key === "Enter" || e.key === " ") {
						e.preventDefault();
						setFlipped((f) => !f);
					}
				}}
				className="relative flex flex-1 cursor-pointer items-center justify-center p-5 pb-20"
				style={{
					perspective: "1100px",
					background:
						"radial-gradient(circle at 50% 38%, #262626 0%, #101010 100%)",
				}}
			>
				{/* Outer tilt wrapper */}
				<div
					className="relative h-full max-h-[280px] aspect-[5/7] transition-transform duration-150 ease-out"
					style={{
						transform: `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg) scale(${tilt.active ? 1.03 : 1})`,
						transformStyle: "preserve-3d",
					}}
				>
					{/* Inner 180deg flip wrapper */}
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
								boxShadow: "0 18px 36px rgba(0,0,0,0.65)",
							}}
						>
							<img
								src={frontSrc}
								alt={`${title} - Anverso`}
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
								boxShadow: "0 18px 36px rgba(0,0,0,0.65)",
							}}
						>
							<img
								src={backSrc}
								alt={`${title} - Reverso`}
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

			{/* Bottom gradient + title + Girar pill */}
			<div
				className="pointer-events-none absolute inset-x-0 bottom-0 h-28"
				style={{
					background:
						"linear-gradient(to top, rgba(16,16,16,0.98) 0%, rgba(16,16,16,0.7) 55%, transparent 100%)",
				}}
			/>

			<div className="relative z-10 mt-auto flex items-end justify-between gap-3 p-5">
				<div className="min-w-0 space-y-0.5">
					<div className="flex items-center gap-1.5">
						<h2 className="truncate text-[17px] font-semibold tracking-[-0.3px] text-white leading-tight">
							Clevergy Cards
						</h2>
						<a
							href="https://clevergy-cards.pages.dev/"
							target="_blank"
							rel="noopener noreferrer"
							onClick={(e) => e.stopPropagation()}
							aria-label="Ver los 50 cromos"
							className="text-white/45 transition hover:text-white"
						>
							<ArrowUpRight className="h-3.5 w-3.5" />
						</a>
					</div>
					<p className="truncate text-[13px] text-white/60">
						{title} · {flipped ? "Reverso" : "Anverso"}
					</p>
				</div>

				<button
					type="button"
					onClick={() => setFlipped((f) => !f)}
					className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-full bg-white px-3.5 text-xs font-medium text-black transition-opacity duration-150 hover:opacity-90 active:scale-[0.97]"
				>
					<RotateCw
						className={cn(
							"h-3.5 w-3.5 text-black/75 transition-transform duration-500",
							flipped && "rotate-180",
						)}
					/>
					<span>Girar</span>
				</button>
			</div>
		</article>
	);
}
