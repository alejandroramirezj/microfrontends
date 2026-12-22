import {
	Check,
	ChevronLeft,
	ChevronRight,
	Dices,
	Maximize2,
	X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

interface ShrekCharacter {
	id: number;
	name: string;
	category: string;
	image: string;
	available: boolean;
	reservedByMe: boolean;
	description: string;
}

interface CharactersResponse {
	total: number;
	reservedCount: number;
	availableCount: number;
	characters: ShrekCharacter[];
}

export interface ShrekWidgetProps {
	apiBaseUrl?: string;
	embedded?: boolean;
	className?: string;
	filter?: string;
	character?: string;
	lang?: string;
}

function getAnonUserId(): string {
	const KEY = "mfe_shrek_anon_uid";
	try {
		const existing = window.localStorage.getItem(KEY);
		if (existing) return existing;
		const fresh =
			typeof crypto !== "undefined" && "randomUUID" in crypto
				? crypto.randomUUID()
				: `shrek-${Math.random().toString(36).slice(2, 12)}`;
		window.localStorage.setItem(KEY, fresh);
		return fresh;
	} catch {
		return "shrek-guest";
	}
}

export function ShrekWidget({
	apiBaseUrl = "",
	embedded = false,
	className,
	filter,
	character: initialCharacter,
	lang,
}: ShrekWidgetProps) {
	const isEn = Boolean(lang?.toLowerCase().startsWith("en"));
	const [characters, setCharacters] = useState<ShrekCharacter[]>([]);
	const [index, setIndex] = useState(0);
	const [loading, setLoading] = useState(true);
	const [spinning, setSpinning] = useState(false);
	const [popKey, setPopKey] = useState(0);
	const [saving, setSaving] = useState(false);
	const [modalOpen, setModalOpen] = useState(false);
	const dialogRef = useRef<HTMLDialogElement | null>(null);
	const spinTimers = useRef<number[]>([]);
	const userIdRef = useRef<string>("");

	useEffect(() => {
		userIdRef.current = getAnonUserId();
	}, []);

	useEffect(() => {
		const dialog = dialogRef.current;
		if (!dialog) return;
		if (modalOpen && !dialog.open) dialog.showModal();
		else if (!modalOpen && dialog.open) dialog.close();
	}, [modalOpen]);

	useEffect(() => {
		let cancelled = false;
		setLoading(true);
		const uid = getAnonUserId();
		userIdRef.current = uid;
		const qs = filter === "available" ? "?filter=available" : "";
		fetch(`${apiBaseUrl}/api/characters${qs}`, {
			headers: { "X-Shrek-User": uid },
		})
			.then((r) => {
				if (!r.ok) throw new Error(`HTTP ${r.status}`);
				return r.json() as Promise<CharactersResponse>;
			})
			.then((json) => {
				if (cancelled) return;
				const list = json.characters ?? [];
				setCharacters(list);
				if (initialCharacter && list.length > 0) {
					const targetId = Number.parseInt(initialCharacter, 10);
					const found = list.findIndex((c) => c.id === targetId);
					setIndex(found >= 0 ? found : 0);
				} else {
					setIndex(0);
				}
				setLoading(false);
			})
			.catch(() => {
				if (!cancelled) setLoading(false);
			});

		return () => {
			cancelled = true;
			for (const t of spinTimers.current) window.clearTimeout(t);
		};
	}, [apiBaseUrl, filter, initialCharacter]);

	const current = characters[index] ?? null;

	function goTo(nextIdx: number) {
		if (characters.length === 0 || spinning) return;
		const wrapped =
			((nextIdx % characters.length) + characters.length) % characters.length;
		setIndex(wrapped);
		setPopKey((k) => k + 1);
	}

	function spinRandom() {
		if (characters.length <= 1 || spinning) return;
		for (const t of spinTimers.current) window.clearTimeout(t);
		spinTimers.current = [];
		setSpinning(true);

		// Prefer available costumes if any exist
		const pool = characters
			.map((c, idx) => ({ c, idx }))
			.filter((x) => x.c.available && x.idx !== index);
		const candidates = pool.length > 0 ? pool : characters.map((c, idx) => ({ c, idx }));
		const finalPick =
			candidates[Math.floor(Math.random() * candidates.length)].idx;

		// Smooth decelerating slot-machine roulette (9 steps)
		const delays = [55, 115, 185, 265, 360, 470, 600, 760, 950];
		delays.forEach((ms, step) => {
			const timer = window.setTimeout(() => {
				const isLast = step === delays.length - 1;
				const next = isLast
					? finalPick
					: Math.floor(Math.random() * characters.length);
				setIndex(next);
				setPopKey((k) => k + 1);
				if (isLast) {
					setSpinning(false);
				}
			}, ms);
			spinTimers.current.push(timer);
		});
	}

	async function toggleReserve(target: ShrekCharacter) {
		if (saving) return;
		if (!target.available && !target.reservedByMe) return;
		setSaving(true);
		const action = target.reservedByMe ? "release" : "reserve";
		try {
			const res = await fetch(`${apiBaseUrl}/api/reserve`, {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					characterId: target.id,
					userId: userIdRef.current || getAnonUserId(),
					action,
				}),
			});
			if (res.ok) {
				const json = (await res.json()) as {
					available: boolean;
					reservedByMe: boolean;
				};
				setCharacters((prev) =>
					prev.map((c) =>
						c.id === target.id
							? {
									...c,
									available: json.available,
									reservedByMe: json.reservedByMe,
								}
							: c,
					),
				);
			}
		} finally {
			setSaving(false);
		}
	}

	const bgGlow = !current
		? "radial-gradient(circle at 50% 42%, rgba(132,204,22,0.18) 0%, var(--mfe-surface, #141414) 70%)"
		: current.reservedByMe
			? "radial-gradient(circle at 50% 42%, rgba(56,189,248,0.24) 0%, var(--mfe-surface, #141414) 72%)"
			: current.available
				? "radial-gradient(circle at 50% 42%, rgba(132,204,22,0.26) 0%, var(--mfe-surface, #141414) 72%)"
				: "radial-gradient(circle at 50% 42%, rgba(251,113,133,0.22) 0%, var(--mfe-surface, #141414) 72%)";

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
				background: bgGlow,
				transition: "background 450ms ease, color 200ms ease",
			}}
		>
			<style>{`
				@keyframes shrekPop {
					0% { opacity: 0.45; transform: translateY(10px) scale(0.92); }
					60% { opacity: 1; transform: translateY(-3px) scale(1.03); }
					100% { opacity: 1; transform: translateY(0) scale(1); }
				}
				@keyframes shrekFloat {
					0%, 100% { transform: translateY(0px); }
					50% { transform: translateY(-5px); }
				}
			`}</style>

			{/* Top minimal bar: #001 + availability dot */}
			<div className="relative z-10 flex items-center justify-between px-4 pt-4">
				<span
					className="font-mono text-[11px] font-medium tracking-wider"
					style={{ color: "var(--mfe-fg-muted, rgba(255,255,255,0.5))" }}
				>
					{current ? `#${String(current.id).padStart(3, "0")}` : "#---"}
				</span>

				{current && (
					<span
						className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[10px] font-medium backdrop-blur-md"
						style={{
							backgroundColor: current.reservedByMe
								? "rgba(56,189,248,0.18)"
								: current.available
									? "rgba(132,204,22,0.18)"
									: "rgba(251,113,133,0.18)",
							color: current.reservedByMe
								? "#7dd3fc"
								: current.available
									? "#bef264"
									: "#fda4af",
						}}
					>
						<span
							className="h-1.5 w-1.5 rounded-full"
							style={{
								backgroundColor: current.reservedByMe
									? "#38bdf8"
									: current.available
										? "#84cc16"
										: "#fb7185",
							}}
						/>
						{current.reservedByMe
							? isEn
								? "Yours"
								: "Tuyo"
							: current.available
								? isEn
									? "Free"
									: "Libre"
								: isEn
									? "Taken"
									: "Pillado"}
					</span>
				)}
			</div>

			{/* Hero character stage */}
			<div className="relative flex flex-1 items-center justify-center px-6 pt-2 pb-16">
				{loading ? (
					<div className="h-36 w-36 animate-pulse rounded-full bg-white/5" />
				) : current ? (
					<div
						key={popKey}
						onClick={() => !spinning && setModalOpen(true)}
						className="relative flex h-full w-full cursor-pointer items-center justify-center"
						style={{
							animation: spinning
								? "none"
								: "shrekPop 320ms cubic-bezier(0.22, 1, 0.36, 1) forwards",
						}}
					>
						<img
							src={current.image}
							alt={current.name}
							draggable={false}
							className="max-h-[240px] max-w-full object-contain drop-shadow-[0_18px_28px_rgba(0,0,0,0.65)] transition-transform duration-200"
							style={{
								animation: spinning
									? "none"
									: "shrekFloat 4.2s ease-in-out infinite",
								filter:
									!current.available && !current.reservedByMe && !spinning
										? "saturate(0.75)"
										: undefined,
							}}
						/>
					</div>
				) : null}

				{/* Subtle left/right hover arrows */}
				{characters.length > 1 && (
					<>
						<button
							type="button"
							onClick={() => goTo(index - 1)}
							disabled={spinning}
							aria-label={isEn ? "Previous character" : "Personaje anterior"}
							className="absolute top-1/2 left-2.5 z-10 inline-flex h-8 w-8 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-black/45 text-white/75 opacity-0 backdrop-blur-md transition group-hover:opacity-100 hover:bg-black/75 hover:text-white disabled:opacity-0"
						>
							<ChevronLeft className="h-4 w-4" />
						</button>
						<button
							type="button"
							onClick={() => goTo(index + 1)}
							disabled={spinning}
							aria-label={isEn ? "Next character" : "Siguiente personaje"}
							className="absolute top-1/2 right-2.5 z-10 inline-flex h-8 w-8 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-black/45 text-white/75 opacity-0 backdrop-blur-md transition group-hover:opacity-100 hover:bg-black/75 hover:text-white disabled:opacity-0"
						>
							<ChevronRight className="h-4 w-4" />
						</button>
					</>
				)}
			</div>

			{/* Bottom scrim + Name + Actions */}
			<div
				className="pointer-events-none absolute inset-x-0 bottom-0 h-32"
				style={{
					background:
						"var(--mfe-scrim, linear-gradient(to top, rgba(12,12,12,0.95) 0%, rgba(12,12,12,0.55) 55%, transparent 100%))",
				}}
			/>

			<div className="relative z-10 mt-auto flex items-end justify-between gap-2 px-4 pb-4">
				<div className="min-w-0">
					<h3
						className="truncate text-[17px] leading-tight font-semibold tracking-tight"
						style={{ color: "var(--mfe-fg, #ffffff)" }}
					>
						{current?.name ?? (isEn ? "Shrek Party" : "Fiesta Shrek")}
					</h3>
					<p
						className="mt-0.5 truncate text-[12px]"
						style={{ color: "var(--mfe-fg-muted, rgba(255,255,255,0.55))" }}
					>
						{current?.category ?? (isEn ? "49 characters" : "49 personajes")}
					</p>
				</div>

				<div className="flex shrink-0 items-center gap-1.5">
					<button
						type="button"
						onClick={() => setModalOpen(true)}
						aria-label={isEn ? "View details and reserve" : "Ver detalles y reservar"}
						title={isEn ? "Details" : "Ver detalles"}
						className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full backdrop-blur-md transition hover:opacity-85 active:scale-[0.95]"
						style={{
							backgroundColor: "var(--mfe-surface-subtle, rgba(255,255,255,0.1))",
							color: "var(--mfe-fg, #ffffff)",
						}}
					>
						<Maximize2 className="h-3.5 w-3.5" />
					</button>
					<button
						type="button"
						onClick={spinRandom}
						disabled={spinning || characters.length <= 1}
						className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full px-3.5 text-xs font-medium transition hover:opacity-90 active:scale-[0.96] disabled:opacity-60"
						style={{
							backgroundColor: "var(--mfe-btn-bg, #ffffff)",
							color: "var(--mfe-btn-fg, #000000)",
						}}
					>
						<Dices
							className={cn("h-3.5 w-3.5", spinning && "animate-spin")}
						/>
						<span>
							{spinning ? (isEn ? "Spinning..." : "Girando...") : isEn ? "Spin" : "Sortear"}
						</span>
					</button>
				</div>
			</div>

			{/* Native Top-Layer <dialog> with character details + anonymous reservation + quick picker */}
			<dialog
				ref={dialogRef}
				onClose={() => setModalOpen(false)}
				onClick={(e) => {
					if (e.target === dialogRef.current) setModalOpen(false);
				}}
				className="m-auto w-[min(92vw,440px)] max-w-none overflow-hidden rounded-[22px] bg-[#141414] p-0 text-white backdrop:bg-black/80 backdrop:backdrop-blur-md"
				style={{ border: "1px solid rgba(255,255,255,0.12)" }}
			>
				{modalOpen && current && (
					<div className="flex flex-col">
						<div
							className="relative flex h-60 items-center justify-center p-6"
							style={{ background: bgGlow }}
						>
							<button
								type="button"
								onClick={() => setModalOpen(false)}
								aria-label="Cerrar"
								className="absolute top-3 right-3 inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-black/55 text-white/80 transition hover:bg-black hover:text-white"
							>
								<X className="h-4 w-4" />
							</button>
							<img
								src={current.image}
								alt={current.name}
								className="max-h-full max-w-full object-contain drop-shadow-[0_14px_24px_rgba(0,0,0,0.6)]"
							/>
						</div>

						<div className="space-y-4 p-5">
							<div className="flex items-start justify-between gap-3">
								<div>
									<p className="font-mono text-[11px] text-white/45">
										#{String(current.id).padStart(3, "0")} · {current.category}
									</p>
									<h4 className="mt-0.5 text-xl font-semibold tracking-tight">
										{current.name}
									</h4>
								</div>
								<span
									className="rounded-full px-2.5 py-1 text-[11px] font-medium"
									style={{
										backgroundColor: current.reservedByMe
											? "rgba(56,189,248,0.18)"
											: current.available
												? "rgba(132,204,22,0.18)"
												: "rgba(251,113,133,0.18)",
										color: current.reservedByMe
											? "#7dd3fc"
											: current.available
												? "#bef264"
												: "#fda4af",
									}}
								>
									{current.reservedByMe
										? isEn
											? "Reserved by you"
											: "Reservado por ti"
										: current.available
											? isEn
												? "Available"
												: "Disponible"
											: isEn
												? "Already taken"
												: "Ya reservado"}
								</span>
							</div>

							{current.description && (
								<p className="text-[13px] leading-relaxed text-white/65">
									{current.description}
								</p>
							)}

							<div className="flex items-center gap-2 pt-1">
								<button
									type="button"
									onClick={() => void toggleReserve(current)}
									disabled={saving || (!current.available && !current.reservedByMe)}
									className={cn(
										"inline-flex h-10 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-full text-xs font-medium transition disabled:cursor-not-allowed disabled:opacity-40",
										current.reservedByMe
											? "bg-white/10 text-white hover:bg-white/20"
											: "bg-white text-black hover:opacity-90",
									)}
								>
									{current.reservedByMe ? (
										<span>{isEn ? "Release my costume" : "Liberar mi disfraz"}</span>
									) : current.available ? (
										<>
											<Check className="h-3.5 w-3.5" />
											<span>{isEn ? "Reserve costume" : "Reservar disfraz"}</span>
										</>
									) : (
										<span>{isEn ? "Already taken" : "Disfraz ya pillado"}</span>
									)}
								</button>
								<button
									type="button"
									onClick={spinRandom}
									disabled={spinning}
									className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-full bg-white/10 px-4 text-xs font-medium text-white transition hover:bg-white/20"
								>
									<Dices className="h-3.5 w-3.5" />
									<span>{isEn ? "Spin" : "Otro"}</span>
								</button>
							</div>
						</div>
					</div>
				)}
			</dialog>
		</article>
	);
}
