import {
	ArrowUp,
	ArrowUpRight,
	Check,
	Copy,
	Loader2,
	Maximize2,
	RotateCcw,
	Share2,
	Snowflake,
	X,
} from "lucide-react";
import {
	Fragment,
	type FormEvent,
	type ReactNode,
	useCallback,
	useEffect,
	useRef,
	useState,
} from "react";
import { readChatSse } from "../lib/sse";
import { cn } from "../lib/utils";
import type {
	ApiProgressEvent,
	ChatApiResponse,
	ChatMessage,
	PlannerIntent,
	TripOptionCard,
	TripState,
} from "../types";
import { ApiActivityStrip } from "./ApiActivityStrip";
import { DayComparisonCard } from "./DayComparisonCard";
import { PlannerParamBar } from "./PlannerParamBar";
import { SnowCanvas } from "./SnowCanvas";
import { TripCard, formatDateRange } from "./TripCard";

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
		dialogSubtitle: "Tres modos · precios Alps2Alps en vivo",
		placeholder: "Ej: desde Ginebra, 5 personas, marzo...",
		dialogPlaceholder:
			"Afina aeropuerto, fechas o pega tu encuesta de WhatsApp...",
		reset: "Reiniciar",
		expand: "Abrir chat completo",
		close: "Cerrar",
		send: "Enviar",
		snowToggle: "Activar o pausar nieve",
		copyCompare: "Crear enlace de votación",
		copiedCompare: "Enlace copiado · Abrir votación",
		copyLink: "Copiar enlace",
		whatsapp: "Enviar a WhatsApp",
		error:
			"No pude consultar las APIs ahora mismo. Pulsa Reintentar.",
		retry: "Reintentar",
		modes: [
			{
				intent: "compare_resorts" as const,
				label: "No sé dónde esquiar",
				query: "No sé dónde esquiar",
			},
			{
				intent: "compare_days" as const,
				label: "¿Qué día me sale mejor?",
				query: "¿Qué día me sale mejor? Compara sábado y lunes",
			},
			{
				intent: "group_share" as const,
				label: "Decidir en grupo",
				query: "Decidir en grupo: quiero un enlace para WhatsApp",
			},
		],
	},
	en: {
		title: "Alps Ski Trip",
		subtitle: "Live transfers, skis & snow",
		dialogTitle: "Alps2Alps Trip Planner",
		dialogSubtitle: "Three modes · live Alps2Alps prices",
		placeholder: "e.g. from Geneva, 5 people, March...",
		dialogPlaceholder:
			"Refine airport, dates, or paste your WhatsApp poll...",
		reset: "Reset",
		expand: "Open full planner",
		close: "Close",
		send: "Send",
		snowToggle: "Toggle snow effect",
		copyCompare: "Create voting link",
		copiedCompare: "Link copied · Open poll",
		copyLink: "Copy link",
		whatsapp: "Send to WhatsApp",
		error: "Couldn't reach the live APIs. Press Retry.",
		retry: "Retry",
		modes: [
			{
				intent: "compare_resorts" as const,
				label: "Not sure where to ski",
				query: "Not sure where to ski",
			},
			{
				intent: "compare_days" as const,
				label: "Which day is cheapest?",
				query: "Which day is cheapest? Compare Saturday vs Monday",
			},
			{
				intent: "group_share" as const,
				label: "Group decision",
				query: "Group decision: I want a WhatsApp voting link",
			},
		],
	},
} as const;

function renderBold(text: string): ReactNode {
	const parts = text.split(/(\*\*[^*]+\*\*)/g);
	return parts.map((p, idx) => {
		if (p.startsWith("**") && p.endsWith("**") && p.length > 4) {
			return (
				<strong
					key={idx}
					className="font-semibold text-[var(--mfe-fg,#ffffff)]"
				>
					{p.slice(2, -2)}
				</strong>
			);
		}
		return <Fragment key={idx}>{p}</Fragment>;
	});
}

export function Alps2AlpsAskWidget({
	apiBaseUrl = "",
	embedded = false,
	origin,
	lang,
	prompt,
	theme,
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
	const [expanded, setExpanded] = useState(false);
	const [snowEnabled, setSnowEnabled] = useState(true);
	const [creatingCompareId, setCreatingCompareId] = useState<string | null>(null);
	const [compareLinks, setCompareLinks] = useState<Record<string, string>>({});
	const [shareError, setShareError] = useState<string | null>(null);
	const [faviconOk, setFaviconOk] = useState(true);
	const [heroOk, setHeroOk] = useState(true);
	const [copiedShareId, setCopiedShareId] = useState<string | null>(null);

	const dialogRef = useRef<HTMLDialogElement | null>(null);
	const scrollRef = useRef<HTMLDivElement | null>(null);
	const initialPromptSentRef = useRef<string | null>(null);
	const tripStateRef = useRef(tripState);
	tripStateRef.current = tripState;

	useEffect(() => {
		const dialog = dialogRef.current;
		if (!dialog) return;
		if (expanded && !dialog.open) dialog.showModal();
		else if (!expanded && dialog.open) dialog.close();
	}, [expanded]);

	useEffect(() => {
		if (expanded && scrollRef.current) {
			scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
		}
	}, [messages, expanded, loading]);

	const sendQuery = useCallback(
		async (
			rawText: string,
			openModal = true,
			intent?: PlannerIntent,
			stateOverride?: TripState,
		) => {
			const q = rawText.trim();
			if (!q || loading) return;

			if (openModal) setExpanded(true);
			const activeState = stateOverride ?? tripStateRef.current;
			if (stateOverride) {
				tripStateRef.current = stateOverride;
				setTripState(stateOverride);
			}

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
				progress: [],
				retryQuery: q,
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

			const payload = {
				query: q,
				lang: locale,
				origin: activeState.origin || origin,
				arrivalAirport: activeState.arrivalAirport,
				sessionId,
				history: historyPayload,
				tripState: {
					...activeState,
					intent: intent ?? activeState.intent,
				},
				intent: intent ?? activeState.intent,
			};

			const applyResult = (data: ChatApiResponse) => {
				if (data.tripState) setTripState(data.tripState);
				if (data.sessionId) setSessionId(data.sessionId);
				setMessages((prev) =>
					prev.map((m) =>
						m.id === assistantId
							? {
									...m,
									content: data.message,
									trips: data.trips ?? [],
									dayComparison: data.dayComparison ?? null,
									share: data.share ?? null,
									quickReplies: data.quickReplies ?? [],
									loading: false,
								}
							: m,
					),
				);
			};

			try {
				const res = await fetch(`${normalizedBase}/api/chat?stream=1`, {
					method: "POST",
					headers: {
						"Content-Type": "application/json",
						Accept: "text/event-stream",
					},
					body: JSON.stringify(payload),
				});

				if (!res.ok) {
					const data = (await res.json().catch(() => ({}))) as ChatApiResponse;
					throw new Error(data.error || t.error);
				}

				const contentType = res.headers.get("Content-Type") || "";
				if (contentType.includes("text/event-stream") && res.body) {
					const data = await readChatSse(
						res,
						(event: ApiProgressEvent) => {
							setMessages((prev) =>
								prev.map((m) =>
									m.id === assistantId
										? { ...m, progress: [...(m.progress ?? []), event] }
										: m,
								),
							);
						},
						locale,
					);
					applyResult(data);
				} else {
					const data = (await res.json()) as ChatApiResponse;
					applyResult(data);
				}
			} catch (err) {
				const raw =
					err instanceof Error && err.message ? err.message : t.error;
				const msg =
					raw === "Failed to fetch" || raw.startsWith("HTTP")
						? t.error
						: raw;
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
		[loading, locale, messages, normalizedBase, origin, sessionId, t.error],
	);

	useEffect(() => {
		const p = prompt?.trim();
		if (p && initialPromptSentRef.current !== p) {
			initialPromptSentRef.current = p;
			void sendQuery(p, false);
		}
	}, [prompt, sendQuery]);

	function modeState(): TripState {
		return {
			...tripStateRef.current,
			arrivalAirport: tripStateRef.current.arrivalAirport || "GVA",
			groupSize: tripStateRef.current.groupSize || 5,
		};
	}

	function runMode(mode: (typeof t.modes)[number]) {
		const next = { ...modeState(), intent: mode.intent };
		const airport = next.arrivalAirport || "GVA";
		const pax = next.groupSize || 5;
		const query =
			locale === "en"
				? `${mode.query} from ${airport}, ${pax} people`
				: `${mode.query} desde ${airport}, ${pax} personas`;
		void sendQuery(query, true, mode.intent, next);
	}

	function handleSubmit(e: FormEvent) {
		e.preventDefault();
		void sendQuery(input, true);
	}

	function handleReset() {
		setMessages([]);
		setTripState(origin ? { origin } : {});
		setInput("");
		setShareError(null);
	}

	async function handleCreateComparisonDossier(
		msgId: string,
		verdict: string,
		trips: TripOptionCard[],
	) {
		if (trips.length === 0 || creatingCompareId === msgId) return;
		setCreatingCompareId(msgId);
		setShareError(null);
		try {
			const res = await fetch(`${normalizedBase}/api/trips`, {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					mode: "compare",
					lang: locale,
					verdict,
					trips,
					deadlineHours: 48,
				}),
			});
			const data = (await res.json()) as { url?: string; error?: string };
			if (!res.ok || !data.url) {
				throw new Error(data.error || t.error);
			}
			setCompareLinks((prev) => ({ ...prev, [msgId]: data.url! }));
			navigator.clipboard?.writeText(data.url).catch(() => {});
		} catch (err) {
			setShareError(
				err instanceof Error
					? err.message
					: locale === "en"
						? "Could not create the voting link."
						: "No pude crear el enlace de votación.",
			);
		} finally {
			setCreatingCompareId(null);
		}
	}

	function renderAvatar(sizeClass = "h-8 w-8") {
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
		tripState.arrivalAirport,
		tripState.startDate && tripState.endDate
			? formatDateRange(tripState.startDate, tripState.endDate, locale)
			: null,
		tripState.groupSize
			? `${tripState.groupSize} ${locale === "en" ? "people" : "personas"}`
			: null,
		tripState.origin,
	]
		.filter(Boolean)
		.join(" · ");

	return (
		<>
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
				<SnowCanvas
					enabled={snowEnabled && !expanded}
					density="card"
					theme={theme}
					className="z-10"
				/>

				<div
					className={cn(
						"relative z-20 flex shrink-0 items-center justify-between gap-2 px-4 pb-2",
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

				<div className="relative z-20 min-h-0 flex-1 px-4 py-1.5">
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

				<div className="relative z-20 shrink-0 space-y-1.5 px-4 py-2">
					{t.modes.map((mode) => (
						<button
							key={mode.intent}
							type="button"
							onClick={() => runMode(mode)}
							className="flex w-full cursor-pointer items-center justify-between rounded-xl border border-[var(--mfe-border,rgba(255,255,255,0.12))] bg-[var(--mfe-surface-subtle,rgba(255,255,255,0.06))] px-3 py-1.5 text-left text-[12px] font-medium text-[var(--mfe-fg,#ffffff)] transition-colors hover:border-[#3185FA] hover:text-[#3185FA]"
						>
							<span>{mode.label}</span>
							<ArrowUpRight className="h-3.5 w-3.5 opacity-70" />
						</button>
					))}
				</div>

				<form
					onSubmit={handleSubmit}
					className="relative z-20 shrink-0 px-4 pb-4 pt-1"
				>
					<label className="sr-only" htmlFor="alps-card-input">
						{t.placeholder}
					</label>
					<div className="flex items-center gap-1.5 rounded-full border border-[var(--mfe-border,rgba(255,255,255,0.14))] bg-[var(--mfe-surface-subtle,rgba(255,255,255,0.06))] py-1.5 pl-3.5 pr-1.5 transition-colors focus-within:border-[#3185FA]">
						<input
							id="alps-card-input"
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

			<dialog
				ref={dialogRef}
				aria-labelledby="alps-planner-title"
				onCancel={(e) => {
					e.preventDefault();
					const nestedOpen = dialogRef.current?.querySelector("dialog[open]");
					if (nestedOpen) return;
					setExpanded(false);
				}}
				onClick={(e) => {
					if (e.target === dialogRef.current) setExpanded(false);
				}}
				className="m-auto h-[min(820px,94dvh)] w-[min(1180px,96vw)] overflow-hidden rounded-[22px] border border-[var(--mfe-border,rgba(255,255,255,0.14))] bg-[var(--mfe-surface,#141414)] p-0 text-[var(--mfe-fg,#ffffff)] shadow-2xl backdrop:bg-black/75 backdrop:backdrop-blur-xs"
			>
				<div className="relative flex h-full w-full flex-col overflow-hidden">
					<SnowCanvas
						enabled={snowEnabled && expanded}
						density="modal"
						theme={theme}
						className="z-0"
					/>

					<div className="relative z-10 flex shrink-0 flex-col gap-2 border-b border-[var(--mfe-border,rgba(255,255,255,0.1))] bg-[var(--mfe-surface,#141414)]/80 px-5 py-3 backdrop-blur-sm">
						<div className="flex items-center justify-between gap-3">
							<div className="flex min-w-0 items-center gap-2.5">
								{renderAvatar("h-8 w-8")}
								<div className="min-w-0">
									<div
										id="alps-planner-title"
										className="truncate text-[14px] font-semibold leading-tight text-[var(--mfe-fg,#ffffff)]"
									>
										{t.dialogTitle}
									</div>
									<div className="truncate text-[11.5px] text-[var(--mfe-fg-muted,rgba(255,255,255,0.58))]">
										{summaryMeta || t.dialogSubtitle}
									</div>
								</div>
							</div>

							<div className="flex shrink-0 items-center gap-1.5">
								<button
									type="button"
									onClick={() => setSnowEnabled((s) => !s)}
									aria-label={t.snowToggle}
									title={t.snowToggle}
									className={cn(
										"inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border transition-colors",
										snowEnabled
											? "border-[#3185FA]/45 bg-[#3185FA]/15 text-[#3185FA]"
											: "border-[var(--mfe-border,rgba(255,255,255,0.12))] bg-[var(--mfe-surface-subtle,rgba(255,255,255,0.06))] text-[var(--mfe-fg-muted,rgba(255,255,255,0.6))]",
									)}
								>
									<Snowflake className="h-3.5 w-3.5" />
								</button>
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
						<PlannerParamBar
							tripState={tripState}
							lang={locale}
							onChange={setTripState}
						/>
					</div>

					<div
						ref={scrollRef}
						className="alps-scroll relative z-10 min-h-0 flex-1 overflow-y-auto px-5 py-4"
					>
						{messages.length === 0 ? (
							<div className="mx-auto flex max-w-xl flex-col items-center justify-center py-10 text-center">
								{renderAvatar("h-12 w-12")}
								<h3 className="mt-3 text-[16px] font-semibold text-[var(--mfe-fg,#ffffff)]">
									{t.title}
								</h3>
								<p className="mt-1 text-[13px] text-[var(--mfe-fg-muted,rgba(255,255,255,0.65))]">
									{locale === "en"
										? "Pick a mode, set the arrival airport, dates and group size. I never assume a departure city."
										: "Elige un modo, indica aeropuerto de llegada, fechas y grupo. Nunca asumo ciudad de salida."}
								</p>
								<div className="mt-5 flex w-full flex-col gap-2">
									{t.modes.map((mode) => (
										<button
											key={mode.intent}
											type="button"
											onClick={() => runMode(mode)}
											className="cursor-pointer rounded-xl border border-[var(--mfe-border,rgba(255,255,255,0.14))] bg-[var(--mfe-surface-subtle,rgba(255,255,255,0.06))] px-3.5 py-2.5 text-[13px] font-medium text-[var(--mfe-fg,#ffffff)] transition-colors hover:border-[#3185FA] hover:text-[#3185FA]"
										>
											{mode.label}
										</button>
									))}
								</div>
							</div>
						) : (
							<div className="space-y-4">
								{messages.map((msg) =>
									msg.role === "user" ? (
										<div key={msg.id} className="flex justify-end">
											<div className="max-w-[80%] rounded-2xl rounded-br-md bg-[#142C52] px-3.5 py-2 text-[13px] leading-snug text-white">
												{msg.content}
											</div>
										</div>
									) : (
										<div key={msg.id} className="space-y-3">
											{(msg.loading || (msg.progress && msg.progress.length > 0) || msg.error) && (
												<ApiActivityStrip
													events={msg.progress ?? []}
													lang={locale}
													showRetry={Boolean(msg.error)}
													onRetry={
														msg.retryQuery
															? () => void sendQuery(msg.retryQuery!, true)
															: undefined
													}
												/>
											)}

											{msg.loading ? (
												<p className="text-[12.5px] text-[var(--mfe-fg-muted,rgba(255,255,255,0.7))]">
													{locale === "en"
														? "Quoting live APIs with the parameters above…"
														: "Cotizando APIs en vivo con los parámetros de arriba…"}
												</p>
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
														{renderBold(msg.content)}
													</p>

													{msg.error && msg.retryQuery && (
														<button
															type="button"
															onClick={() =>
																void sendQuery(msg.retryQuery!, true)
															}
															className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#3185FA] px-3 py-1.5 text-[12px] font-semibold text-white"
														>
															<RotateCcw className="h-3.5 w-3.5" />
															{t.retry}
														</button>
													)}

													{msg.dayComparison && (
														<DayComparisonCard
															comparison={msg.dayComparison}
															lang={locale}
														/>
													)}

													{msg.trips && msg.trips.length > 0 && (
														<div
															className={cn(
																"grid grid-cols-1 gap-3.5",
																msg.trips.length >= 3
																	? "lg:grid-cols-3"
																	: msg.trips.length === 2
																		? "md:grid-cols-2"
																		: "",
															)}
														>
															{msg.trips.map((trip) => (
																<TripCard
																	key={`${msg.id}-${trip.resortId}`}
																	trip={trip}
																	lang={locale}
																	apiBaseUrl={normalizedBase}
																/>
															))}
														</div>
													)}

													{msg.share && (
														<div className="flex flex-wrap items-center gap-1.5">
															<a
																href={msg.share.whatsappUrl}
																target="_blank"
																rel="noreferrer"
																className="inline-flex items-center gap-1 rounded-full bg-[#25D366] px-3 py-1.5 text-[11.5px] font-semibold text-[#0b101b] hover:opacity-90"
															>
																<Share2 className="h-3.5 w-3.5" />
																<span>{t.whatsapp}</span>
															</a>
															<button
																type="button"
																onClick={() => {
																	navigator.clipboard
																		?.writeText(msg.share!.dossierUrl)
																		.catch(() => {});
																	setCopiedShareId(msg.id);
																	setTimeout(() => setCopiedShareId(null), 2200);
																}}
																className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-[#3185FA]/40 bg-[#3185FA]/10 px-3 py-1.5 text-[11.5px] font-semibold text-[#3185FA]"
															>
																{copiedShareId === msg.id ? (
																	<Check className="h-3.5 w-3.5" />
																) : (
																	<Copy className="h-3.5 w-3.5" />
																)}
																<span>{t.copyLink}</span>
															</button>
															{msg.share.quoteUrl && (
																<a
																	href={msg.share.quoteUrl}
																	target="_blank"
																	rel="noreferrer"
																	className="inline-flex items-center gap-1 rounded-full bg-[#3185FA] px-3 py-1.5 text-[11.5px] font-semibold text-white"
																>
																	<span>
																		{locale === "en"
																			? "Alps2Alps quote"
																			: "Cotización Alps2Alps"}
																	</span>
																	<ArrowUpRight className="h-3.5 w-3.5" />
																</a>
															)}
														</div>
													)}

													<div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
														<div className="flex flex-wrap gap-1.5">
															{msg.quickReplies?.map((qr) => (
																<button
																	key={qr}
																	type="button"
																	onClick={() => void sendQuery(qr, true)}
																	className="cursor-pointer rounded-full border border-[var(--mfe-border,rgba(255,255,255,0.14))] bg-[var(--mfe-surface-subtle,rgba(255,255,255,0.06))] px-3 py-1.5 text-[11.5px] font-medium text-[var(--mfe-fg,#ffffff)] transition-colors hover:border-[#3185FA] hover:text-[#3185FA]"
																>
																	{qr}
																</button>
															))}
														</div>

														{msg.trips && msg.trips.length >= 2 && !msg.share && (
															compareLinks[msg.id] ? (
																<div className="flex items-center gap-1.5">
																	<a
																		href={compareLinks[msg.id]}
																		target="_blank"
																		rel="noreferrer"
																		className="inline-flex items-center gap-1 rounded-full bg-[#3185FA] px-3 py-1.5 text-[11.5px] font-semibold text-white hover:bg-[#2756A0]"
																	>
																		<Check className="h-3.5 w-3.5" />
																		<span>{t.copiedCompare}</span>
																		<ArrowUpRight className="h-3.5 w-3.5" />
																	</a>
																	<a
																		href={`https://wa.me/?text=${encodeURIComponent(
																			locale === "en"
																				? `Vote for our Alps ski trip destination here: ${compareLinks[msg.id]}`
																				: `Votad aquí nuestra escapada de esquí a los Alpes: ${compareLinks[msg.id]}`,
																		)}`}
																		target="_blank"
																		rel="noreferrer"
																		className="inline-flex items-center gap-1 rounded-full bg-[#25D366] px-3 py-1.5 text-[11.5px] font-semibold text-[#0b101b] hover:opacity-90"
																	>
																		<Share2 className="h-3.5 w-3.5" />
																		<span>WhatsApp</span>
																	</a>
																</div>
															) : (
																<button
																	type="button"
																	disabled={creatingCompareId === msg.id}
																	onClick={() =>
																		void handleCreateComparisonDossier(
																			msg.id,
																			msg.content,
																			msg.trips ?? [],
																		)
																	}
																	className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#3185FA]/40 bg-[#3185FA]/10 px-3 py-1.5 text-[11.5px] font-semibold text-[#3185FA] transition-colors hover:bg-[#3185FA] hover:text-white disabled:opacity-50"
																>
																	{creatingCompareId === msg.id ? (
																		<Loader2 className="h-3.5 w-3.5 animate-spin" />
																	) : (
																		<Share2 className="h-3.5 w-3.5" />
																	)}
																	<span>{t.copyCompare}</span>
																</button>
															)
														)}
													</div>
													{shareError && (
														<p className="text-[12px] text-[#FF6B4A]">{shareError}</p>
													)}
												</>
											)}
										</div>
									),
								)}
							</div>
						)}
					</div>

					<form
						onSubmit={handleSubmit}
						className="relative z-10 shrink-0 border-t border-[var(--mfe-border,rgba(255,255,255,0.1))] bg-[var(--mfe-surface,#141414)]/80 px-5 py-3 backdrop-blur-sm"
					>
						<label className="sr-only" htmlFor="alps-dialog-input">
							{t.dialogPlaceholder}
						</label>
						<div className="flex items-center gap-2 rounded-full border border-[var(--mfe-border,rgba(255,255,255,0.14))] bg-[var(--mfe-surface-subtle,rgba(255,255,255,0.06))] py-1.5 pl-4 pr-1.5 transition-colors focus-within:border-[#3185FA]">
							<input
								id="alps-dialog-input"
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
