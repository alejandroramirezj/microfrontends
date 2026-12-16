import { ArrowUpRight, Volume2, VolumeX } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import {
	type GameStatus,
	OfficeRunEngine,
	SCREEN_H,
	SCREEN_W,
} from "@/game/engine";
import { sfx } from "@/game/sfx";
import { cn } from "@/lib/utils";

export interface GameBoyWidgetProps {
	embedded?: boolean;
	className?: string;
	theme?: "dark" | "classic";
}

export function GameBoyWidget({
	embedded = false,
	className,
	theme = "dark",
}: GameBoyWidgetProps) {
	const canvasRef = useRef<HTMLCanvasElement | null>(null);
	const rootRef = useRef<HTMLElement | null>(null);
	const engineRef = useRef<OfficeRunEngine | null>(null);
	const rafRef = useRef<number | null>(null);

	const [status, setStatus] = useState<GameStatus>("title");
	const [soundOn, setSoundOn] = useState(false);

	const drawOnce = useCallback(() => {
		const canvas = canvasRef.current;
		const engine = engineRef.current;
		if (!canvas || !engine) return;
		const ctx = canvas.getContext("2d");
		if (!ctx) return;
		engine.render(ctx);
	}, []);

	// Initialize engine once
	useEffect(() => {
		const engine = new OfficeRunEngine((nextStatus) => {
			setStatus(nextStatus);
		});
		engineRef.current = engine;
		drawOnce();
		return () => {
			if (rafRef.current !== null) {
				cancelAnimationFrame(rafRef.current);
				rafRef.current = null;
			}
		};
	}, [drawOnce]);

	// Run rAF ONLY while status === "playing" (0% CPU when idle!)
	useEffect(() => {
		if (status !== "playing") {
			if (rafRef.current !== null) {
				cancelAnimationFrame(rafRef.current);
				rafRef.current = null;
			}
			drawOnce();
			return;
		}

		let lastTime = performance.now();
		const loop = (now: number) => {
			const dt = (now - lastTime) / 1000;
			lastTime = now;
			const engine = engineRef.current;
			const canvas = canvasRef.current;
			if (!engine || !canvas) return;
			engine.update(dt);
			const ctx = canvas.getContext("2d");
			if (ctx) engine.render(ctx);

			if (engine.status === "playing") {
				rafRef.current = requestAnimationFrame(loop);
			} else {
				rafRef.current = null;
			}
		};

		rafRef.current = requestAnimationFrame(loop);
		return () => {
			if (rafRef.current !== null) {
				cancelAnimationFrame(rafRef.current);
				rafRef.current = null;
			}
		};
	}, [status, drawOnce]);

	// Keyboard controls ONLY when playing or when Game Boy has focus (never hijacks page scroll!)
	useEffect(() => {
		function onKeyDown(e: KeyboardEvent) {
			const engine = engineRef.current;
			if (!engine) return;

			const isPlaying = engine.status === "playing";
			const hasFocus = rootRef.current?.matches(":focus-within");
			if (!isPlaying && !hasFocus) return;

			if (e.code === "Space" || e.code === "ArrowUp" || e.code === "KeyW") {
				e.preventDefault();
				engine.jump();
				drawOnce();
			} else if (e.code === "ArrowDown" || e.code === "KeyS") {
				e.preventDefault();
				engine.setDuck(true);
			} else if (e.code === "ArrowLeft" && engine.status === "title") {
				e.preventDefault();
				engine.nextCharacter(-1);
				drawOnce();
			} else if (e.code === "ArrowRight" && engine.status === "title") {
				e.preventDefault();
				engine.nextCharacter(1);
				drawOnce();
			} else if (e.code === "Enter") {
				e.preventDefault();
				engine.togglePause();
				drawOnce();
			}
		}

		function onKeyUp(e: KeyboardEvent) {
			const engine = engineRef.current;
			if (!engine) return;
			if (e.code === "ArrowDown" || e.code === "KeyS") {
				engine.setDuck(false);
			}
		}

		window.addEventListener("keydown", onKeyDown);
		window.addEventListener("keyup", onKeyUp);
		return () => {
			window.removeEventListener("keydown", onKeyDown);
			window.removeEventListener("keyup", onKeyUp);
		};
	}, [drawOnce]);

	function toggleSound() {
		const next = !soundOn;
		sfx.enabled = next;
		setSoundOn(next);
		if (next) sfx.click();
	}

	const isClassic = theme === "classic";

	return (
		<article
			ref={rootRef}
			tabIndex={0}
			aria-label="Clevergy Game Boy"
			className={cn(
				"relative flex flex-1 flex-col justify-between overflow-hidden p-3.5 select-none focus:outline-none",
				embedded
					? "rounded-none"
					: "aspect-[4/5] max-w-[380px] rounded-[20px] border border-white/10",
				className,
			)}
			style={{
				...(embedded ? { width: "100%", height: "100%" } : {}),
				background: isClassic
					? "linear-gradient(160deg, #d7d4cb 0%, #bfbbb0 100%)"
					: "linear-gradient(160deg, #252527 0%, #151517 100%)",
			}}
		>
			{/* Sunken LCD Bezel */}
			<div className="rounded-[12px] bg-[#1b1c20] p-2.5 shadow-[inset_0_2px_6px_rgba(0,0,0,0.75)]">
				<div className="mb-1.5 flex items-center justify-between px-0.5">
					<div className="flex items-center gap-1.5">
						<span
							className="h-1.5 w-1.5 rounded-full bg-red-500"
							style={{
								boxShadow:
									status === "playing"
										? "0 0 8px rgba(239,68,68,0.95)"
										: "0 0 3px rgba(239,68,68,0.5)",
							}}
						/>
						<span className="text-[9px] font-semibold tracking-[0.14em] uppercase text-white/45">
							CLEVERGY BOY
						</span>
					</div>
					<a
						href="https://clevergy-game.pages.dev/"
						target="_blank"
						rel="noopener noreferrer"
						title="Abrir juego completo (5 mundos)"
						className="inline-flex items-center gap-0.5 text-[9px] font-medium text-white/45 transition hover:text-white"
					>
						<span>Full</span>
						<ArrowUpRight className="h-2.5 w-2.5" />
					</a>
				</div>

				{/* 240x150 Pixelated DMG-01 LCD Screen */}
				<div
					onPointerDown={() => {
						engineRef.current?.jump();
						drawOnce();
					}}
					className="relative aspect-[16/10] w-full cursor-pointer overflow-hidden rounded-[6px] bg-[#9bbc0f] shadow-[inset_0_2px_8px_rgba(15,56,15,0.45)]"
				>
					<canvas
						ref={canvasRef}
						width={SCREEN_W}
						height={SCREEN_H}
						className="gb-pixel-canvas block h-full w-full"
					/>
					{/* Subtle LCD scanline grid */}
					<div
						className="pointer-events-none absolute inset-0 opacity-[0.07]"
						style={{
							backgroundImage:
								"repeating-linear-gradient(0deg, #0f380f 0px, #0f380f 1px, transparent 1px, transparent 3px)",
						}}
					/>
				</div>
			</div>

			{/* Tactile Controls Area: D-Pad + A/B */}
			<div className="mt-3 flex flex-1 flex-col justify-between">
				<div className="flex items-center justify-between px-2 pt-1">
					{/* Cross D-Pad */}
					<div className="relative h-[78px] w-[78px]">
						{/* Up */}
						<button
							type="button"
							aria-label="Saltar"
							onPointerDown={(e) => {
								e.preventDefault();
								engineRef.current?.jump();
								drawOnce();
							}}
							className="absolute top-0 left-1/2 h-[28px] w-[24px] -translate-x-1/2 cursor-pointer rounded-t-[5px] bg-[#111113] shadow-[inset_0_1px_0_rgba(255,255,255,0.12)] active:bg-[#050506]"
						/>
						{/* Down */}
						<button
							type="button"
							aria-label="Agacharse"
							onPointerDown={(e) => {
								e.preventDefault();
								engineRef.current?.setDuck(true);
							}}
							onPointerUp={() => engineRef.current?.setDuck(false)}
							onPointerLeave={() => engineRef.current?.setDuck(false)}
							className="absolute bottom-0 left-1/2 h-[28px] w-[24px] -translate-x-1/2 cursor-pointer rounded-b-[5px] bg-[#111113] shadow-[inset_0_-1px_0_rgba(0,0,0,0.6)] active:bg-[#050506]"
						/>
						{/* Left */}
						<button
							type="button"
							aria-label="Personaje anterior"
							onPointerDown={(e) => {
								e.preventDefault();
								if (engineRef.current?.status === "title") {
									engineRef.current.nextCharacter(-1);
									drawOnce();
								}
							}}
							className="absolute top-1/2 left-0 h-[24px] w-[28px] -translate-y-1/2 cursor-pointer rounded-l-[5px] bg-[#111113] active:bg-[#050506]"
						/>
						{/* Right */}
						<button
							type="button"
							aria-label="Personaje siguiente"
							onPointerDown={(e) => {
								e.preventDefault();
								if (engineRef.current?.status === "title") {
									engineRef.current.nextCharacter(1);
									drawOnce();
								}
							}}
							className="absolute top-1/2 right-0 h-[24px] w-[28px] -translate-y-1/2 cursor-pointer rounded-r-[5px] bg-[#111113] active:bg-[#050506]"
						/>
						{/* Center pivot */}
						<div className="pointer-events-none absolute top-1/2 left-1/2 h-[24px] w-[24px] -translate-x-1/2 -translate-y-1/2 bg-[#111113] flex items-center justify-center">
							<span className="h-2.5 w-2.5 rounded-full bg-black/55" />
						</div>
					</div>

					{/* Crimson A & B Buttons (classic angled layout) */}
					<div className="flex items-center gap-3 -rotate-18 pr-1">
						<div className="flex flex-col items-center gap-1 pt-4">
							<button
								type="button"
								aria-label="Botón B (Agacharse)"
								onPointerDown={(e) => {
									e.preventDefault();
									engineRef.current?.setDuck(true);
								}}
								onPointerUp={() => engineRef.current?.setDuck(false)}
								onPointerLeave={() => engineRef.current?.setDuck(false)}
								className="h-10 w-10 cursor-pointer rounded-full bg-[#9b1b42] shadow-[0_3px_0_#5c0d25,inset_0_1px_1px_rgba(255,255,255,0.3)] transition-transform active:translate-y-[2px] active:shadow-none"
							/>
							<span
								className={cn(
									"text-[9px] font-bold tracking-wider",
									isClassic ? "text-black/60" : "text-white/45",
								)}
							>
								B
							</span>
						</div>

						<div className="flex flex-col items-center gap-1 pb-4">
							<button
								type="button"
								aria-label="Botón A (Saltar / Jugar)"
								onPointerDown={(e) => {
									e.preventDefault();
									engineRef.current?.jump();
									drawOnce();
								}}
								className="h-10 w-10 cursor-pointer rounded-full bg-[#9b1b42] shadow-[0_3px_0_#5c0d25,inset_0_1px_1px_rgba(255,255,255,0.3)] transition-transform active:translate-y-[2px] active:shadow-none"
							/>
							<span
								className={cn(
									"text-[9px] font-bold tracking-wider",
									isClassic ? "text-black/60" : "text-white/45",
								)}
							>
								A
							</span>
						</div>
					</div>
				</div>

				{/* Bottom SELECT (Sound) & START (Play/Pause) pills */}
				<div className="mt-2 flex items-center justify-center gap-5 pb-1">
					<button
						type="button"
						onClick={toggleSound}
						aria-label={soundOn ? "Silenciar sonido" : "Activar sonido 8-bit"}
						className="flex cursor-pointer flex-col items-center gap-1 group/sel"
					>
						<span className="h-2.5 w-9 rounded-full bg-[#111113] shadow-[inset_0_1px_2px_rgba(0,0,0,0.8)] transition group-active/sel:scale-95" />
						<span
							className={cn(
								"inline-flex items-center gap-0.5 text-[8px] font-bold tracking-[0.14em]",
								isClassic ? "text-black/55" : "text-white/40",
							)}
						>
							{soundOn ? (
								<Volume2 className="h-2.5 w-2.5" />
							) : (
								<VolumeX className="h-2.5 w-2.5" />
							)}
							SFX
						</span>
					</button>

					<button
						type="button"
						onClick={() => {
							engineRef.current?.togglePause();
							drawOnce();
						}}
						aria-label="Start / Pausa"
						className="flex cursor-pointer flex-col items-center gap-1 group/start"
					>
						<span className="h-2.5 w-9 rounded-full bg-[#111113] shadow-[inset_0_1px_2px_rgba(0,0,0,0.8)] transition group-active/start:scale-95" />
						<span
							className={cn(
								"text-[8px] font-bold tracking-[0.14em]",
								isClassic ? "text-black/55" : "text-white/40",
							)}
						>
							START
						</span>
					</button>
				</div>
			</div>
		</article>
	);
}
