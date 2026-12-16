import { Maximize2, Play, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

const GAME_URL = "https://clevergy-game.pages.dev/";
const COVER_URL =
	"https://media.alerami.com/assets/proyectos/clevergy-game/mundo-1-la-oficina.opt-800.webp";

export interface ClevergyGameWidgetProps {
	embedded?: boolean;
	className?: string;
}

export function ClevergyGameWidget({
	embedded = false,
	className,
}: ClevergyGameWidgetProps) {
	const [inlinePlaying, setInlinePlaying] = useState(false);
	const [modalOpen, setModalOpen] = useState(false);
	const [frameLoaded, setFrameLoaded] = useState(false);
	const dialogRef = useRef<HTMLDialogElement | null>(null);

	useEffect(() => {
		const dialog = dialogRef.current;
		if (!dialog) return;
		if (modalOpen && !dialog.open) {
			dialog.showModal();
		} else if (!modalOpen && dialog.open) {
			dialog.close();
		}
	}, [modalOpen]);

	function openFull() {
		setInlinePlaying(false);
		setFrameLoaded(false);
		setModalOpen(true);
	}

	function startInline() {
		setFrameLoaded(false);
		setInlinePlaying(true);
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
			{!inlinePlaying ? (
				<>
					{/* Real Clevergy Game cover (0% CPU until user clicks Jugar) */}
					<img
						src={COVER_URL}
						alt="Clevergy Game"
						onClick={startInline}
						className="absolute inset-0 h-full w-full cursor-pointer object-cover transition-transform duration-500 ease-out group-hover:scale-[1.02]"
					/>

					<div
						className="pointer-events-none absolute inset-x-0 bottom-0 h-32"
						style={{
							background:
								"linear-gradient(to top, rgba(0,0,0,0.85) 0%, rgba(0,0,0,0.35) 55%, transparent 100%)",
						}}
					/>

					{/* Clean floating bottom action bar */}
					<div className="relative z-10 mt-auto flex items-center justify-end gap-2 p-4">
						<button
							type="button"
							onClick={openFull}
							aria-label="Jugar en pantalla grande"
							title="Abrir en grande"
							className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-black/60 text-white backdrop-blur-md transition hover:bg-black/80 active:scale-[0.95]"
							style={{ border: "1px solid rgba(255,255,255,0.16)" }}
						>
							<Maximize2 className="h-3.5 w-3.5" />
						</button>

						<button
							type="button"
							onClick={startInline}
							aria-label="Jugar a Clevergy Game"
							className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full bg-white px-4 text-xs font-medium text-black transition-opacity duration-150 hover:opacity-90 active:scale-[0.97]"
						>
							<Play className="h-3.5 w-3.5 fill-black" />
							<span>Jugar</span>
						</button>
					</div>
				</>
			) : (
				/* Live real Clevergy Game running in portrait Game Boy mode inside the 4:5 tile */
				<div className="relative h-full w-full flex-1 bg-black">
					{!frameLoaded && (
						<div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-2 bg-[#141414]">
							<div className="h-7 w-7 animate-spin rounded-full border-2 border-white/20 border-t-white" />
							<span className="text-[11px] font-medium text-white/55">
								Cargando Clevergy Game...
							</span>
						</div>
					)}
					<iframe
						src={GAME_URL}
						title="Clevergy Game"
						allow="autoplay; fullscreen; gamepad"
						onLoad={() => setFrameLoaded(true)}
						className="block h-full w-full border-0"
					/>

					{/* Minimal floating top-right controls to expand or unload */}
					<div className="absolute top-2.5 right-2.5 z-20 flex items-center gap-1">
						<button
							type="button"
							onClick={openFull}
							aria-label="Ampliar juego"
							title="Ampliar"
							className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-full bg-black/70 text-white/85 backdrop-blur-md transition hover:bg-black hover:text-white"
							style={{ border: "1px solid rgba(255,255,255,0.16)" }}
						>
							<Maximize2 className="h-3 w-3" />
						</button>
						<button
							type="button"
							onClick={() => setInlinePlaying(false)}
							aria-label="Cerrar juego"
							title="Cerrar"
							className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-full bg-black/70 text-white/85 backdrop-blur-md transition hover:bg-black hover:text-white"
							style={{ border: "1px solid rgba(255,255,255,0.16)" }}
						>
							<X className="h-3.5 w-3.5" />
						</button>
					</div>
				</div>
			)}

			{/* Native Top-Layer <dialog> for full-size 5-world gameplay */}
			<dialog
				ref={dialogRef}
				onClose={() => setModalOpen(false)}
				onClick={(e) => {
					if (e.target === dialogRef.current) setModalOpen(false);
				}}
				className="m-auto h-[min(92vh,820px)] w-[min(96vw,1180px)] max-w-none overflow-hidden rounded-[22px] bg-black p-0 text-white backdrop:bg-black/85 backdrop:backdrop-blur-md"
				style={{ border: "1px solid rgba(255,255,255,0.14)" }}
			>
				{modalOpen && (
					<div className="relative h-full w-full bg-black">
						<button
							type="button"
							onClick={() => setModalOpen(false)}
							aria-label="Cerrar Clevergy Game"
							className="absolute top-3 right-3 z-20 inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-black/75 text-white/85 backdrop-blur-md transition hover:bg-black hover:text-white"
							style={{ border: "1px solid rgba(255,255,255,0.18)" }}
						>
							<X className="h-4 w-4" />
						</button>
						<iframe
							src={GAME_URL}
							title="Clevergy Game Fullscreen"
							allow="autoplay; fullscreen; gamepad"
							className="block h-full w-full border-0"
						/>
					</div>
				)}
			</dialog>
		</article>
	);
}
