import { ArrowUp, Loader2, Maximize2, RotateCcw, X } from "lucide-react";
import {
	type FormEvent,
	useCallback,
	useEffect,
	useRef,
	useState,
} from "react";
import { cn } from "../lib/utils";
import type { ChatApiResponse, ChatMessage, TripState } from "../types";
import { TripCard } from "./TripCard";

const CARD_HERO_PHOTO =
	"https://images.unsplash.com/photo-1551524559-8af4e6624178?auto=format&fit=crop&w=900&q=80";

export interface Alps2AlpsAskWidgetProps {
	apiBaseUrl?: string;
	embedded?: boolean;
	origin?: string;
	lang?: string;
	prompt?: string;
	theme?: string;
	className?: string;
}

const COPY = {
	es: {
		title: "Escapada a los Alpes",
		subtitle: "Transfer, esquís y nieve en vivo",
		dialogTitle: "Planificador Alps2Alps",
		dialogSubtitle: "Transfers y alquiler reales · Nieve en vivo",
		placeholder: "Ej: 5 desde Madrid en marzo...",
		dialogPlaceholder: "Afina fechas, cambia aeropuerto o pega tu encuesta de WhatsApp...",
		reset: "Reiniciar",
		expand: "Abrir chat completo",
		close: "Cerrar",
		send: "Enviar",
		error: "No pude consultar las APIs ahora mismo. Prueba de nuevo en unos segundos.",
		loadingSteps: [
			"Cotizando transfer en Alps2Alps...",
			"Consultando alquiler de esquís en Alps2Alps...",
			"Comprobando nieve en vivo...",
		],
		row1: [
			"5 amigos desde Madrid, 4 días en marzo, buen après-ski",
			"Escapada corta desde Málaga con poco coche",
			"Te pego las fechas del grupo de WhatsApp",
		],
		row2: [
			"4 amigos desde Barcelona, presupuesto ajustado",
			"Poco transfer desde Ginebra en febrero",
			"Mucha nieve en marzo para 6 personas",
		],
	},
	en: {
		title: "Alps Ski Trip",
		subtitle: "Live transfers, skis & snow",
		dialogTitle: "Alps2Alps Trip Planner",
		dialogSubtitle: "Live transfers & ski rental · Real snow",
		placeholder: "e.g. 5 friends from Madrid in March...",
		dialogPlaceholder: "Refine dates, airport, or paste your WhatsApp group poll...",
		reset: "Reset",
		expand: "Open full planner",
		close: "Close",
		send: "Send",
		error: "Couldn't reach the live APIs right now. Please try again in a moment.",
		loadingSteps: [
			"Quoting private transfer on Alps2Alps...",
			"Checking live ski rental packs on Alps2Alps...",
			"Checking live snow forecast...",
		],
		row1: [
			"5 friends from Madrid, 4 days in March, good après-ski",
			"Short trip from Málaga with minimal transfer",
			"I'll paste our WhatsApp group dates",
		],
		row2: [
			"4 friends from Barcelona on a budget",
			"Short transfer from Geneva in February",
			"Best snow in March for 6 friends",
		],
	},
} as const;

function MarqueeRow({
	items,
	direction,
	onPick,
}: {
	items: readonly string[];
	direction: "left" | "right";
	onPick: (q: string) => void;
}) {
	const doubled = [...items, ...items];
	return (
		<div className="alps-marquee-mask w-full overflow-hidden py-0.5">
			<div
				className={
					direction === "left"
						? "alps-marquee-left gap-1.5"
						: "alps-marquee-right gap-1.5"
				}
			>
				{doubled.map((q, idx) => (
					<button
						key={`${q}-${idx}`}
						type="button"
						onClick={() => onPick(q)}
						className={cn(
							"shrink-0 cursor-pointer whitespace-nowrap rounded-full px-3 py-1.5 text-[11.5px] leading-none transition-colors",
							"border border-[var(--mfe-border,rgba(255,255,255,0.12))]",
							"bg-[var(--mfe-surface-subtle,rgba(255,255,255,0.06))] text-[var(--mfe-fg-muted,rgba(255,255,255,0.75))]",
							"hover:border-transparent hover:bg-[#3185FA] hover:text-white",
						)}
					>
						{q}
					</button>
				))}
			</div>
		</div>
	);
}

export function Alps2AlpsAskWidget({
	apiBaseUrl = "",
	embedded = false,
	origin,
	lang,
	prompt,
	className,
}: Alps2AlpsAskWidgetProps) {
	const locale: "es" | "en" = lang?.toLowerCase().startsWith("en") ? "en" : "es";
	const t = COPY[locale];
	const normalizedBase = apiBaseUrl.replace(/\/+$/, "");
	const faviconSrc = `${normalizedBase}/alps2alps-favicon.png`;

	const [input, setInput] = useState("");
	const [messages, setMessages] = useState<ChatMessage[]>([]);
	const [tripState, setTripState] = useState<TripState>(() =>
		origin ? { origin } : {},
	);
	const [sessionId, setSessionId] = useState<string>(() =>
		typeof crypto !== "undefined" && crypto.randomUUID
			? crypto.randomUUID().slice(0, 12)
			: `a2a-${Date.now().toString(36)}`,
	);
	const [loading, setLoading] = useState(false);
	const [loadingStepIdx, setLoadingStepIdx] = useState(0);
	const [expanded, setExpanded] = useState(false);
	const [faviconOk, setFaviconOk] = useState(true);
	const [heroOk, setHeroOk] = useState(true);

	const dialogRef = useRef<HTMLDialogElement | null>(null);
	const scrollRef = useRef<HTMLDivElement | null>(null);
	const initialPromptSentRef = useRef<string | null>(null);

	useEffect(() => {
		const dialog = dialogRef.current;
		if (!dialog) return;
		if (expanded && !dialog.open) dialog.showModal();
		else if (!expanded && dialog.open) dialog.close();
	}, [expanded]);

	useEffect(() => {
		if (!loading) {
			setLoadingStepIdx(0);
			return;
		}
		const iv = setInterval(() => {
			setLoadingStepIdx((prev) => (prev + 1) % t.loadingSteps.length);
		}, 1400);
		return () => clearInterval(iv);
	}, [loading, t.loadingSteps.length]);

	useEffect(() => {
		if (expanded && scrollRef.current) {
			scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
		}
	}, [messages, expanded, loading]);

	const sendQuery = useCallback(
		async (rawText: string, openModal = true) => {
			const q = rawText.trim();
			if (!q || loading) return;

			if (openModal) setExpanded(true);

			const userMsg: ChatMessage = {
				id: `u-${Date.now()}`,
				role: "user",
				content: q,
			};
			const assistantId = `a-${Date.now() + 1}`;
			const pendingMsg: ChatMessage = {
				id: assistantId,
				role: "assistant",
				content: "",
				loading: true,
			};

			const historyPayload = messages
				.filter((m) => !m.loading && !m.error)
				.slice(-6)
				.map((m) => ({
					role: m.role,
					content: m.content,
				}));

			setMessages((prev) => [...prev, userMsg, pendingMsg]);
			setInput("");
			setLoading(true);

			try {
				const res = await fetch(`${normalizedBase}/api/chat`, {
					method: "POST",
					headers: { "Content-Type": "application/json" },
					body: JSON.stringify({
						query: q,
						lang: locale,
						origin,
						sessionId,
						history: historyPayload,
						tripState,
					}),
				});
				const data = (await res.json()) as ChatApiResponse;
				if (!res.ok) {
					throw new Error(data.error || `HTTP ${res.status}`);
				}

				if (data.tripState) setTripState(data.tripState);
				if (data.sessionId) setSessionId(data.sessionId);

				setMessages((prev) =>
					prev.map((m) =>
						m.id === assistantId
							? {
									...m,
									content: data.message,
									trips: data.trips ?? [],
									quickReplies: data.quickReplies ?? [],
									loading: false,
								}
							: m,
					),
				);
			} catch (err) {
				const msg =
					err instanceof Error && err.message && !err.message.startsWith("HTTP")
						? err.message
						: t.error;
				setMessages((prev) =>
					prev.map((m) =>
						m.id === assistantId
							? { ...m, content: msg, loading: false, error: true }
							: m,
					),
				);
			} finally {
				setLoading(false);
			}
		},
		[loading, locale, messages, normalizedBase, origin, sessionId, t.error, tripState],
	);

	useEffect(() => {
		const p = prompt?.trim();
		if (p && initialPromptSentRef.current !== p) {
			initialPromptSentRef.current = p;
			void sendQuery(p, false);
		}
	}, [prompt, sendQuery]);

	function handleSubmit(e: FormEvent) {
		e.preventDefault();
		void sendQuery(input, true);
	}

	function handleReset() {
		setMessages([]);
		setTripState(origin ? { origin } : {});
		setInput("");
	}

	function renderAvatar(sizeClass = "h-9 w-9") {
		if (faviconOk) {
			return (
				<img
					src={faviconSrc}
					alt="Alps2Alps"
					onError={() => setFaviconOk(false)}
					className={cn(
						sizeClass,
						"shrink-0 rounded-full bg-[#142C52] object-cover p-0.5",
					)}
				/>
			);
		}
		return (
			<span
				className={cn(
					sizeClass,
					"inline-flex shrink-0 items-center justify-center rounded-full bg-[#142C52] text-[11px] font-bold text-white",
				)}
			>
				A2A
			</span>
		);
	}

	const summaryMeta = [
		tripState.origin,
		tripState.startDate && tripState.endDate
			? `${tripState.startDate} → ${tripState.endDate}`
			: null,
		tripState.groupSize
			? `${tripState.groupSize} ${locale === "en" ? "friends" : "amigos"}`
			: null,
	]
		.filter(Boolean)
		.join(" · ");

	return (
		<>
			{/* 4:5 Hub Card: ultra-visual entry, zero awkward scroll */}
			<section
				className={cn(
					"relative flex w-full flex-col justify-between overflow-hidden",
					"bg-[var(--mfe-surface,#141414)] text-[var(--mfe-fg,#ffffff)]",
					embedded
						? "h-full"
						: "aspect-[4/5] max-w-[380px] rounded-[20px] border border-[var(--mfe-border,rgba(255,255,255,0.1))]",
					className,
				)}
			>
				{/* Header */}
				<div
					className={cn(
						"flex shrink-0 items-center justify-between gap-2 px-4 pb-2",
						embedded ? "pt-6" : "pt-4",
					)}
				>
					<div className="flex min-w-0 items-center gap-2.5">
						{renderAvatar("h-8 w-8")}
						<div className="min-w-0">
							<h2 className="truncate text-[14px] font-semibold leading-tight tracking-tight text-[var(--mfe-fg,#ffffff)]">
								{t.title}
							</h2>
							<p className="truncate text-[11.5px] leading-tight text-[var(--mfe-fg-muted,rgba(255,255,255,0.58))]">
								{t.subtitle}
							</p>
						</div>
					</div>
					<button
						type="button"
						onClick={() => setExpanded(true)}
						aria-label={t.expand}
						title={t.expand}
						className="inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-[var(--mfe-border,rgba(255,255,255,0.12))] bg-[var(--mfe-surface-subtle,rgba(255,255,255,0.06))] text-[var(--mfe-fg-muted,rgba(255,255,255,0.65))] transition-colors hover:text-[var(--mfe-fg,#ffffff)]"
					>
						<Maximize2 className="h-3.5 w-3.5" />
					</button>
				</div>

				{/* Visual Alpine Hero Photo */}
				<div className="min-h-0 flex-1 px-4 py-1.5">
					<button
						type="button"
						onClick={() => setExpanded(true)}
						className="group relative block h-full w-full cursor-pointer overflow-hidden rounded-2xl border border-[var(--mfe-border,rgba(255,255,255,0.1))]"
						style={{
							background: "linear-gradient(135deg, #142C52 0%, #3185FA 100%)",
						}}
					>
						{heroOk && (
							<img
								src={CARD_HERO_PHOTO}
								alt={t.title}
								onError={() => setHeroOk(false)}
								className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
							/>
						)}
					</button>
				</div>

				{/* 2-Row Smooth Marquee Starter Chips */}
				<div className="shrink-0 space-y-1.5 py-2">
					<MarqueeRow
						items={t.row1}
						direction="left"
						onPick={(q) => void sendQuery(q, true)}
					/>
					<MarqueeRow
						items={t.row2}
						direction="right"
						onPick={(q) => void sendQuery(q, true)}
					/>
				</div>

				{/* Direct Chat Input Bar */}
				<form onSubmit={handleSubmit} className="shrink-0 px-4 pb-4 pt-1">
					<div className="flex items-center gap-1.5 rounded-full border border-[var(--mfe-border,rgba(255,255,255,0.14))] bg-[var(--mfe-surface-subtle,rgba(255,255,255,0.06))] py-1.5 pl-3.5 pr-1.5 transition-colors focus-within:border-[#3185FA]">
						<input
							type="text"
							value={input}
							onChange={(e) => setInput(e.target.value)}
							placeholder={t.placeholder}
							maxLength={400}
							className="min-w-0 flex-1 bg-transparent text-[12.5px] text-[var(--mfe-fg,#ffffff)] placeholder:text-[var(--mfe-fg-muted,rgba(255,255,255,0.48))] focus:outline-none"
						/>
						<button
							type="submit"
							disabled={loading || !input.trim()}
							aria-label={t.send}
							className="inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full bg-[#3185FA] text-white transition-colors hover:bg-[#2756A0] disabled:cursor-not-allowed disabled:opacity-35"
						>
							{loading ? (
								<Loader2 className="h-3.5 w-3.5 animate-spin" />
							) : (
								<ArrowUp className="h-3.5 w-3.5" />
							)}
						</button>
					</div>
				</form>
			</section>

			{/* Native Top-Layer <dialog> for Full Conversational Planner + Visual Trip Cards */}
			<dialog
				ref={dialogRef}
				onCancel={(e) => {
					e.preventDefault();
					setExpanded(false);
				}}
				onClick={(e) => {
					if (e.target === dialogRef.current) setExpanded(false);
				}}
				className="m-auto h-[min(740px,90dvh)] w-[min(920px,95vw)] overflow-hidden rounded-[22px] border border-[var(--mfe-border,rgba(255,255,255,0.14))] bg-[var(--mfe-surface,#141414)] p-0 text-[var(--mfe-fg,#ffffff)] shadow-2xl backdrop:bg-black/70 backdrop:backdrop-blur-xs"
			>
				<div className="flex h-full w-full flex-col">
					{/* Dialog Header */}
					<div className="flex shrink-0 items-center justify-between gap-3 border-b border-[var(--mfe-border,rgba(255,255,255,0.1))] px-5 py-3.5">
						<div className="flex min-w-0 items-center gap-2.5">
							{renderAvatar("h-8 w-8")}
							<div className="min-w-0">
								<div className="truncate text-[14px] font-semibold leading-tight text-[var(--mfe-fg,#ffffff)]">
									{t.dialogTitle}
								</div>
								<div className="truncate text-[11.5px] text-[var(--mfe-fg-muted,rgba(255,255,255,0.58))]">
									{summaryMeta || t.dialogSubtitle}
								</div>
							</div>
						</div>

						<div className="flex shrink-0 items-center gap-2">
							{messages.length > 0 && (
								<button
									type="button"
									onClick={handleReset}
									className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--mfe-border,rgba(255,255,255,0.12))] bg-[var(--mfe-surface-subtle,rgba(255,255,255,0.06))] px-2.5 text-[12px] font-medium text-[var(--mfe-fg-muted,rgba(255,255,255,0.7))] transition-colors hover:text-[var(--mfe-fg,#ffffff)]"
								>
									<RotateCcw className="h-3.5 w-3.5" />
									<span>{t.reset}</span>
								</button>
							)}
							<button
								type="button"
								onClick={() => setExpanded(false)}
								aria-label={t.close}
								className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-[var(--mfe-border,rgba(255,255,255,0.12))] bg-[var(--mfe-surface-subtle,rgba(255,255,255,0.06))] text-[var(--mfe-fg-muted,rgba(255,255,255,0.7))] transition-colors hover:text-[var(--mfe-fg,#ffffff)]"
							>
								<X className="h-4 w-4" />
							</button>
						</div>
					</div>

					{/* Conversation Thread */}
					<div
						ref={scrollRef}
						className="alps-scroll min-h-0 flex-1 overflow-y-auto px-5 py-4"
					>
						{messages.length === 0 ? (
							<div className="mx-auto flex max-w-xl flex-col items-center justify-center py-10 text-center">
								{renderAvatar("h-12 w-12")}
								<h3 className="mt-3 text-[16px] font-semibold text-[var(--mfe-fg,#ffffff)]">
									{t.title}
								</h3>
								<p className="mt-1 text-[13px] text-[var(--mfe-fg-muted,rgba(255,255,255,0.65))]">
									{locale === "en"
										? "Tell me your departure city, rough dates and group size, or paste your WhatsApp poll to compare live Alps2Alps transfers, ski rentals and snow."
										: "Cuéntame desde dónde salís, fechas aproximadas y cuántos sois, o pega vuestra encuesta de WhatsApp para comparar transfers, alquiler y nieve reales."}
								</p>
								<div className="mt-5 flex flex-wrap justify-center gap-2">
									{t.row1.map((chip) => (
										<button
											key={chip}
											type="button"
											onClick={() => void sendQuery(chip, true)}
											className="cursor-pointer rounded-full border border-[var(--mfe-border,rgba(255,255,255,0.14))] bg-[var(--mfe-surface-subtle,rgba(255,255,255,0.06))] px-3.5 py-2 text-[12px] font-medium text-[var(--mfe-fg,#ffffff)] transition-colors hover:border-transparent hover:bg-[#3185FA] hover:text-white"
										>
											{chip}
										</button>
									))}
								</div>
							</div>
						) : (
							<div className="space-y-4">
								{messages.map((msg) =>
									msg.role === "user" ? (
										<div key={msg.id} className="flex justify-end">
											<div className="max-w-[82%] rounded-2xl rounded-br-md bg-[#142C52] px-3.5 py-2 text-[13px] leading-snug text-white">
												{msg.content}
											</div>
										</div>
									) : (
										<div key={msg.id} className="space-y-3">
											{msg.loading ? (
												<div className="space-y-3">
													<div className="inline-flex items-center gap-2 rounded-xl border border-[#3185FA]/35 bg-[#3185FA]/10 px-3.5 py-2 text-[12.5px] font-medium text-[#3185FA]">
														<Loader2 className="h-3.5 w-3.5 animate-spin" />
														<span>{t.loadingSteps[loadingStepIdx]}</span>
													</div>
													<div className="grid grid-cols-1 gap-4 md:grid-cols-2">
														{[0, 1].map((idx) => (
															<div
																key={idx}
																className="h-72 animate-pulse rounded-2xl border border-[var(--mfe-border,rgba(255,255,255,0.08))] bg-[var(--mfe-surface-subtle,rgba(255,255,255,0.05))]"
															/>
														))}
													</div>
												</div>
											) : (
												<>
													<p
														className={cn(
															"text-[13px] leading-relaxed",
															msg.error
																? "text-[#FF6B4A]"
																: "text-[var(--mfe-fg,#ffffff)]/90",
														)}
													>
														{msg.content}
													</p>

													{msg.trips && msg.trips.length > 0 && (
														<div
															className={cn(
																"grid grid-cols-1 gap-4",
																msg.trips.length >= 2 && "md:grid-cols-2",
															)}
														>
															{msg.trips.map((trip) => (
																<TripCard
																	key={`${msg.id}-${trip.resortId}`}
																	trip={trip}
																	lang={locale}
																/>
															))}
														</div>
													)}

													{msg.quickReplies && msg.quickReplies.length > 0 && (
														<div className="flex flex-wrap gap-2 pt-0.5">
															{msg.quickReplies.map((qr) => (
																<button
																	key={qr}
																	type="button"
																	onClick={() => void sendQuery(qr, true)}
																	className="cursor-pointer rounded-full border border-[var(--mfe-border,rgba(255,255,255,0.14))] bg-[var(--mfe-surface-subtle,rgba(255,255,255,0.05))] px-3 py-1.5 text-[12px] font-medium text-[var(--mfe-fg,#ffffff)] transition-colors hover:border-[#3185FA] hover:text-[#3185FA]"
																>
																	{qr}
																</button>
															))}
														</div>
													)}
												</>
											)}
										</div>
									),
								)}
							</div>
						)}
					</div>

					{/* Dialog Footer Input */}
					<form
						onSubmit={handleSubmit}
						className="shrink-0 border-t border-[var(--mfe-border,rgba(255,255,255,0.1))] px-5 py-3"
					>
						<div className="flex items-center gap-2 rounded-full border border-[var(--mfe-border,rgba(255,255,255,0.14))] bg-[var(--mfe-surface-subtle,rgba(255,255,255,0.06))] py-1.5 pl-4 pr-1.5 transition-colors focus-within:border-[#3185FA]">
							<input
								type="text"
								value={input}
								onChange={(e) => setInput(e.target.value)}
								placeholder={t.dialogPlaceholder}
								maxLength={500}
								className="min-w-0 flex-1 bg-transparent text-[13px] text-[var(--mfe-fg,#ffffff)] placeholder:text-[var(--mfe-fg-muted,rgba(255,255,255,0.48))] focus:outline-none"
							/>
							<button
								type="submit"
								disabled={loading || !input.trim()}
								aria-label={t.send}
								className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full bg-[#3185FA] text-white transition-colors hover:bg-[#2756A0] disabled:cursor-not-allowed disabled:opacity-35"
							>
								{loading ? (
									<Loader2 className="h-4 w-4 animate-spin" />
								) : (
									<ArrowUp className="h-4 w-4" />
								)}
							</button>
						</div>
					</form>
				</div>
			</dialog>
		</>
	);
}
