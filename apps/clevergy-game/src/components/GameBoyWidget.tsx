import { Gamepad2, Play, Trophy, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

const GAME_BASE_URL = "https://clevergy-game.pages.dev/";
const COVER_URL =
	"https://media.alerami.com/assets/proyectos/clevergy-game/mundo-1-la-oficina.opt-800.webp";

const WORLD_META: Record<string, { name: string; subtitle: string }> = {
	"1": { name: "La Oficina", subtitle: "Campus Madrid" },
	"6": { name: "Retro Fight", subtitle: "Batalla de tarjetas" },
	"7": { name: "BoliBic Tag", subtitle: "Laser tag en CINK" },
	"8": { name: "Pantano S.Juan", subtitle: "Motos de agua" },
	"9": { name: "La Integración", subtitle: "Inversor y batería" },
};

interface LeaderboardEntry {
	name: string;
	score: number;
	character: string;
	rank: string;
	world: number;
}

interface LeaderboardResponse {
	world: number | null;
	totalPlays: number;
	top: LeaderboardEntry[];
}

export interface ClevergyGameWidgetProps {
	apiBaseUrl?: string;
	embedded?: boolean;
	className?: string;
	world?: string;
	lang?: string;
}

const MEDAL_COLORS = ["#f59e0b", "#94a3b8", "#d97706"];

export function ClevergyGameWidget({
	apiBaseUrl = "",
	embedded = false,
	className,
	world,
	lang,
}: ClevergyGameWidgetProps) {
	const isEn = Boolean(lang?.toLowerCase().startsWith("en"));
	const cleanWorld = world && /^[0-9]+$/.test(world.trim()) ? world.trim() : "";
	const meta = cleanWorld ? WORLD_META[cleanWorld] : null;

	const [modalOpen, setModalOpen] = useState(false);
	const [frameLoaded, setFrameLoaded] = useState(false);
	const [board, setBoard] = useState<LeaderboardResponse | null>(null);
	const [loading, setLoading] = useState(true);
	const dialogRef = useRef<HTMLDialogElement | null>(null);

	const loadLeaderboard = useCallback(() => {
		const qs = cleanWorld ? `?world=${encodeURIComponent(cleanWorld)}` : "";
		fetch(`${apiBaseUrl}/api/leaderboard${qs}`)
			.then((r) => (r.ok ? (r.json() as Promise<LeaderboardResponse>) : null))
			.then((json) => {
				if (json) setBoard(json);
				setLoading(false);
			})
			.catch(() => setLoading(false));
	}, [apiBaseUrl, cleanWorld]);

	useEffect(() => {
		setLoading(true);
		loadLeaderboard();
	}, [loadLeaderboard]);

	useEffect(() => {
		const dialog = dialogRef.current;
		if (!dialog) return;
		if (modalOpen && !dialog.open) {
			dialog.showModal();
		} else if (!modalOpen && dialog.open) {
			dialog.close();
		}
	}, [modalOpen]);

	function openGame() {
		setFrameLoaded(false);
		setModalOpen(true);
	}

	function closeGame() {
		setModalOpen(false);
		// Refresh leaderboard in case the user just beat a record
		loadLeaderboard();
	}

	const iframeUrl = cleanWorld
		? `${GAME_BASE_URL}?embed=1&world=${encodeURIComponent(cleanWorld)}`
		: `${GAME_BASE_URL}?embed=1`;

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
			{/* Top Hero Cover (faithful notebook aesthetic, cleanly framed) */}
			<div
				onClick={openGame}
				className="relative h-[44%] w-full shrink-0 cursor-pointer overflow-hidden"
			>
				<img
					src={COVER_URL}
					alt={meta ? `Clevergy Game — ${meta.name}` : "Clevergy Game"}
					className="h-full w-full object-cover object-center transition-transform duration-500 ease-out group-hover:scale-[1.04]"
				/>
				<div
					className="pointer-events-none absolute inset-0"
					style={{
						background:
							"linear-gradient(to top, rgba(12,12,12,0.88) 0%, rgba(12,12,12,0.28) 55%, rgba(12,12,12,0.12) 100%)",
					}}
				/>

				<div className="absolute inset-x-4 bottom-3 flex items-end justify-between gap-2 text-white">
					<div className="min-w-0">
						<span className="inline-flex items-center gap-1 text-[10px] font-medium tracking-[0.12em] uppercase text-white/75">
							<Gamepad2 className="h-3 w-3" />
							{meta
								? `${isEn ? "World" : "Mundo"} ${cleanWorld}`
								: isEn
									? "5 worlds · Arcade"
									: "5 mundos · Arcade"}
						</span>
						<h3 className="truncate text-[17px] leading-tight font-semibold tracking-tight text-white">
							{meta ? meta.name : "Clevergy Game"}
						</h3>
					</div>
				</div>
			</div>

			{/* Bottom Live Ranking (from clevergy-game-db D1) + Play CTA */}
			<div className="flex flex-1 flex-col justify-between p-4">
				<div>
					<div className="mb-2 flex items-center justify-between">
						<span
							className="inline-flex items-center gap-1.5 text-[11px] font-medium"
							style={{ color: "var(--mfe-fg-muted, rgba(255,255,255,0.55))" }}
						>
							<Trophy className="h-3 w-3 text-amber-400" />
							{meta
								? `Ranking · ${meta.name}`
								: isEn
									? "Live leaderboard"
									: "Ranking en vivo"}
						</span>
						{board && board.totalPlays > 0 && (
							<span
								className="text-[10px] tabular-nums"
								style={{ color: "var(--mfe-fg-muted, rgba(255,255,255,0.45))" }}
							>
								{board.totalPlays} {isEn ? "plays" : "partidas"}
							</span>
						)}
					</div>

					<div className="space-y-1.5">
						{loading ? (
							[0, 1, 2].map((i) => (
								<div
									key={i}
									className="h-7 w-full animate-pulse rounded-lg"
									style={{
										backgroundColor:
											"var(--mfe-surface-subtle, rgba(255,255,255,0.06))",
									}}
								/>
							))
						) : board?.top?.length ? (
							board.top.map((entry, idx) => (
								<div
									key={`${entry.name}-${idx}`}
									className="flex items-center justify-between gap-2 rounded-[10px] px-2.5 py-1.5"
									style={{
										backgroundColor:
											"var(--mfe-surface-subtle, rgba(255,255,255,0.06))",
									}}
								>
									<div className="flex min-w-0 items-center gap-2">
										<span
											className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[9px] font-bold text-black"
											style={{
												backgroundColor: MEDAL_COLORS[idx] ?? "#64748b",
											}}
										>
											{idx + 1}
										</span>
										<span className="truncate text-[12px] font-semibold">
											{entry.name}
										</span>
										{entry.rank && (
											<span
												className="shrink-0 rounded px-1 py-0.2 text-[9px] font-bold"
												style={{
													backgroundColor: "rgba(245,158,11,0.16)",
													color: "#f59e0b",
												}}
											>
												{entry.rank}
											</span>
										)}
									</div>
									<span className="shrink-0 font-mono text-[11px] font-semibold tabular-nums">
										{entry.score.toLocaleString(isEn ? "en-US" : "es-ES")}
									</span>
								</div>
							))
						) : (
							<p
								className="py-3 text-center text-[11px]"
								style={{ color: "var(--mfe-fg-muted, rgba(255,255,255,0.5))" }}
							>
								{isEn ? "Be the first to set a high score" : "Sé el primero en marcar récord"}
							</p>
						)}
					</div>
				</div>

				{/* Primary Play Button (opens widescreen modal on Desktop, full-screen Game Boy on Mobile) */}
				<button
					type="button"
					onClick={openGame}
					aria-label={isEn ? "Play Clevergy Game" : "Jugar a Clevergy Game"}
					className="mt-3 inline-flex h-9 w-full cursor-pointer items-center justify-center gap-1.5 rounded-full text-xs font-medium transition-opacity duration-150 hover:opacity-90 active:scale-[0.98]"
					style={{
						backgroundColor: "var(--mfe-btn-bg, #ffffff)",
						color: "var(--mfe-btn-fg, #000000)",
					}}
				>
					<Play className="h-3.5 w-3.5 fill-current" />
					<span>
						{meta
							? `${isEn ? "Play" : "Jugar a"} ${meta.name}`
							: isEn
								? "Play now"
								: "Jugar ahora"}
					</span>
				</button>
			</div>

			{/* Responsive Native Top-Layer <dialog>:
			    - Mobile (<768px): 100vw × 100dvh full-screen native portrait Game Boy
			    - Desktop (>=768px): large 95vw × 90vh widescreen keyboard play */}
			<dialog
				ref={dialogRef}
				onClose={closeGame}
				onClick={(e) => {
					if (e.target === dialogRef.current) closeGame();
				}}
				className="m-auto h-[100dvh] w-screen max-w-none overflow-hidden rounded-none bg-black p-0 text-white backdrop:bg-black/85 backdrop:backdrop-blur-md md:h-[min(90vh,800px)] md:w-[min(95vw,1180px)] md:rounded-[22px]"
				style={{ border: "1px solid rgba(255,255,255,0.14)" }}
			>
				{modalOpen && (
					<div className="relative h-full w-full bg-black">
						{!frameLoaded && (
							<div className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 bg-[#141414]">
								<div className="h-7 w-7 animate-spin rounded-full border-2 border-white/20 border-t-white" />
								<span className="text-xs font-medium text-white/60">
									{isEn ? "Loading Clevergy Game..." : "Cargando Clevergy Game..."}
								</span>
							</div>
						)}
						<button
							type="button"
							onClick={closeGame}
							aria-label={isEn ? "Close Clevergy Game" : "Cerrar Clevergy Game"}
							title={isEn ? "Close" : "Cerrar"}
							className="absolute top-3 right-3 z-20 inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-black/75 text-white/85 backdrop-blur-md transition hover:bg-black hover:text-white"
							style={{ border: "1px solid rgba(255,255,255,0.18)" }}
						>
							<X className="h-4 w-4" />
						</button>
						<iframe
							src={iframeUrl}
							title="Clevergy Game"
							allow="autoplay; fullscreen; gamepad"
							onLoad={() => setFrameLoaded(true)}
							className="block h-full w-full border-0"
						/>
					</div>
				)}
			</dialog>
		</article>
	);
}
