import { ArrowUp, Loader2, RotateCcw, Share2 } from "lucide-react";
import {
	Fragment,
	type FormEvent,
	type ReactNode,
	useCallback,
	useEffect,
	useRef,
	useState,
} from "react";
import { detectChatFocus } from "../lib/disclosure";
import { readChatSse } from "../lib/sse";
import { cn } from "../lib/utils";
import type {
	ApiProgressEvent,
	ChatApiResponse,
	ChatMessage,
	PlannerIntent,
	TripState,
} from "../types";
import { ApiActivityStrip } from "./ApiActivityStrip";
import { DayComparisonCard } from "./DayComparisonCard";
import { ResortDetailPanel, ResortOptionList } from "./ResortOptionList";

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
		greeting: "Hola — ¿a qué aeropuerto llegáis?",
		placeholder: "Ej: desde Ginebra, 5 personas, marzo…",
		send: "Enviar",
		reset: "Empezar de nuevo",
		error: "No pude consultar ahora mismo. Pulsa Reintentar.",
		retry: "Reintentar",
		whatsapp: "Enviar a WhatsApp",
		book: "Reservar en Alps2Alps",
		chips: [
			{
				intent: "compare_resorts" as const,
				label: "No sé dónde esquiar",
				query: "No sé dónde esquiar desde Ginebra, 5 personas",
			},
			{
				intent: "compare_days" as const,
				label: "¿Sábado o lunes?",
				query: "¿Qué día me sale mejor? Compara sábado y lunes desde Ginebra",
			},
			{
				intent: "group_share" as const,
				label: "Decidir en grupo",
				query: "Decidir en grupo: quiero un enlace para WhatsApp",
			},
		],
	},
	en: {
		greeting: "Hey — which airport are you flying into?",
		placeholder: "e.g. from Geneva, 5 people, March…",
		send: "Send",
		reset: "Start over",
		error: "Couldn't reach live prices. Press Retry.",
		retry: "Retry",
		whatsapp: "Send to WhatsApp",
		book: "Book on Alps2Alps",
		chips: [
			{
				intent: "compare_resorts" as const,
				label: "Not sure where to ski",
				query: "Not sure where to ski from Geneva, 5 people",
			},
			{
				intent: "compare_days" as const,
				label: "Saturday or Monday?",
				query: "Which day is cheapest? Compare Saturday vs Monday from Geneva",
			},
			{
				intent: "group_share" as const,
				label: "Decide as a group",
				query: "Group decision: I want a WhatsApp voting link",
			},
		],
	},
} as const;

function renderBold(text: string): ReactNode {
	const parts = text.split(/(\*\*[^*]+\*\*)/g);
	return parts.map((part, idx) => {
		if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
			return (
				<strong key={idx} className="font-semibold">
					{part.slice(2, -2)}
				</strong>
			);
		}
		return <Fragment key={idx}>{part}</Fragment>;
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
	const isLight = theme === "light";

	const [input, setInput] = useState("");
	const [messages, setMessages] = useState<ChatMessage[]>([]);
	const idle = messages.length === 0;
	const [tripState, setTripState] = useState<TripState>(() =>
		origin ? { origin } : {},
	);
	const [sessionId, setSessionId] = useState<string>(() =>
		typeof crypto !== "undefined" && crypto.randomUUID
			? crypto.randomUUID().slice(0, 12)
			: `a2a-${Date.now().toString(36)}`,
	);
	const [loading, setLoading] = useState(false);

	const scrollRef = useRef<HTMLDivElement | null>(null);
	const initialPromptSentRef = useRef<string | null>(null);
	const tripStateRef = useRef(tripState);
	tripStateRef.current = tripState;

	useEffect(() => {
		const node = scrollRef.current;
		if (!node) return;
		const pin = () => {
			node.scrollTop = node.scrollHeight;
		};
		pin();
		const frame = requestAnimationFrame(pin);
		return () => cancelAnimationFrame(frame);
	}, [messages, loading]);

	const sendQuery = useCallback(
		async (rawText: string, intent?: PlannerIntent, stateOverride?: TripState) => {
			const q = rawText.trim();
			if (!q || loading) return;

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
				.map((m) => ({ role: m.role, content: m.content }));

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
									intent: data.intent,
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
					applyResult((await res.json()) as ChatApiResponse);
				}
			} catch (err) {
				const raw = err instanceof Error && err.message ? err.message : t.error;
				const msg =
					raw === "Failed to fetch" || raw.startsWith("HTTP") ? t.error : raw;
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
			void sendQuery(p);
		}
	}, [prompt, sendQuery]);

	function handleSubmit(e: FormEvent) {
		e.preventDefault();
		void sendQuery(input);
	}

	function handleReset() {
		setMessages([]);
		setTripState(origin ? { origin } : {});
		setInput("");
	}

	return (
		<section
			className={cn(
				"relative flex w-full flex-col overflow-hidden",
				"bg-[var(--mfe-surface,#141414)] text-[var(--mfe-fg,#ffffff)]",
				embedded
					? idle
						? "h-auto min-h-[260px]"
						: "h-[600px] min-h-[560px] max-h-[620px]"
					: idle
						? "h-auto min-h-[260px] max-w-[720px] rounded-[20px] border border-[var(--mfe-border,rgba(255,255,255,0.1))]"
						: "h-[600px] max-h-[620px] max-w-[720px] rounded-[20px] border border-[var(--mfe-border,rgba(255,255,255,0.1))]",
				className,
			)}
			style={
				isLight
					? {
							["--mfe-surface" as string]: "#ffffff",
							["--mfe-fg" as string]: "#111111",
							["--mfe-fg-muted" as string]: "rgba(17,17,17,0.62)",
							["--mfe-border" as string]: "rgba(17,17,17,0.12)",
							["--mfe-surface-subtle" as string]: "rgba(17,17,17,0.04)",
						}
					: undefined
			}
		>
			<div
				ref={scrollRef}
				className="alps-scroll min-h-0 flex-1 overflow-y-auto px-4 py-4"
			>
				{messages.length === 0 ? (
					<div className="flex flex-col gap-4 pb-1">
						<p className="text-[15px] leading-relaxed">{t.greeting}</p>
						<div className="flex flex-wrap gap-1.5">
							{t.chips.map((chip) => (
								<button
									key={chip.intent}
									type="button"
									onClick={() =>
										void sendQuery(chip.query, chip.intent, {
											...tripStateRef.current,
											arrivalAirport: tripStateRef.current.arrivalAirport || "GVA",
											groupSize: tripStateRef.current.groupSize || 5,
											intent: chip.intent,
										})
									}
									className="cursor-pointer rounded-full border border-[var(--mfe-border,rgba(255,255,255,0.14))] bg-[var(--mfe-surface-subtle,rgba(255,255,255,0.05))] px-3 py-1.5 text-[12px]"
								>
									{chip.label}
								</button>
							))}
						</div>
					</div>
				) : (
					<div className="space-y-4">
						{messages.map((msg, index) => {
							if (msg.role === "user") {
								return (
									<div key={msg.id} className="flex justify-end">
										<div className="max-w-[85%] rounded-2xl rounded-br-md bg-[#142C52] px-3.5 py-2 text-[13px] leading-snug text-white">
											{msg.content}
										</div>
									</div>
								);
							}

							const previousUser = [...messages.slice(0, index)]
								.reverse()
								.find((item) => item.role === "user");
							const userTurns = messages
								.slice(0, index + 1)
								.filter((item) => item.role === "user").length;
							const focus = detectChatFocus(
								previousUser?.content || "",
								msg.intent,
								{ isFollowUp: userTurns > 1 },
							);
							const featured = msg.trips?.find((trip) => trip.recommended) || msg.trips?.[0];

							return (
								<div key={msg.id} className="space-y-2">
									{(msg.loading || (msg.progress && msg.progress.length > 0)) && (
										<ApiActivityStrip
											events={msg.progress ?? []}
											lang={locale}
											loading={msg.loading}
										/>
									)}
									{!msg.loading && (
										<>
											<p
												className={cn(
													"text-[13.5px] leading-relaxed",
													msg.error && "text-[#FF6B4A]",
												)}
											>
												{renderBold(msg.content)}
											</p>
											{msg.error && msg.retryQuery && (
												<button
													type="button"
													onClick={() => void sendQuery(msg.retryQuery!)}
													className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#3185FA] px-3 py-1.5 text-[12px] font-semibold text-white"
												>
													<RotateCcw className="h-3.5 w-3.5" />
													{t.retry}
												</button>
											)}
											{focus === "days" && msg.dayComparison && (
												<DayComparisonCard
													comparison={msg.dayComparison}
													lang={locale}
												/>
											)}
											{focus === "default" && msg.trips && msg.trips.length > 0 && (
												<ResortOptionList
													trips={msg.trips}
													lang={locale}
													share={msg.share}
												/>
											)}
											{focus === "video" && featured && (
												<ResortDetailPanel trip={featured} lang={locale} focus="video" />
											)}
											{focus === "snow" && featured && (
												<ResortDetailPanel trip={featured} lang={locale} focus="snow" />
											)}
											{focus === "events" && featured && (
												<ResortDetailPanel trip={featured} lang={locale} focus="events" />
											)}
											{focus === "share" && msg.share && (
												<div className="flex flex-wrap gap-1.5">
													<a
														href={msg.share.whatsappUrl}
														target="_blank"
														rel="noreferrer"
														className="inline-flex h-9 items-center gap-1 rounded-full bg-[#25D366] px-3 text-[12px] font-semibold text-[#0b101b]"
													>
														<Share2 className="h-3.5 w-3.5" />
														{t.whatsapp}
													</a>
													{msg.share.quoteUrl && (
														<a
															href={msg.share.quoteUrl}
															target="_blank"
															rel="noreferrer"
															className="inline-flex h-9 items-center rounded-full bg-[#3185FA] px-3 text-[12px] font-semibold text-white"
														>
															{t.book}
														</a>
													)}
												</div>
											)}
											{msg.quickReplies && msg.quickReplies.length > 0 && focus === "default" && (
												<div className="flex flex-wrap gap-1.5">
													{msg.quickReplies.slice(0, 2).map((qr) => (
														<button
															key={qr}
															type="button"
															onClick={() => void sendQuery(qr)}
															className="cursor-pointer rounded-full border border-[var(--mfe-border,rgba(255,255,255,0.14))] px-3 py-1 text-[11.5px]"
														>
															{qr}
														</button>
													))}
												</div>
											)}
										</>
									)}
								</div>
							);
						})}
					</div>
				)}
			</div>

			<form
				onSubmit={handleSubmit}
				className="shrink-0 border-t border-[var(--mfe-border,rgba(255,255,255,0.1))] px-4 py-3"
			>
				{messages.length > 0 && (
					<button
						type="button"
						onClick={handleReset}
						className="mb-2 cursor-pointer text-[11px] text-[var(--mfe-fg-muted,rgba(255,255,255,0.55))]"
					>
						{t.reset}
					</button>
				)}
				<label className="sr-only" htmlFor="alps-chat-input">
					{t.placeholder}
				</label>
				<div className="flex items-center gap-2 rounded-full border border-[var(--mfe-border,rgba(255,255,255,0.14))] bg-[var(--mfe-surface-subtle,rgba(255,255,255,0.06))] py-1.5 pl-4 pr-1.5">
					<input
						id="alps-chat-input"
						type="text"
						value={input}
						onChange={(e) => setInput(e.target.value)}
						placeholder={t.placeholder}
						maxLength={500}
						className="min-w-0 flex-1 bg-transparent text-[13px] text-[var(--mfe-fg,#ffffff)] placeholder:text-[var(--mfe-fg-muted,rgba(255,255,255,0.48))] focus:outline-none"
					/>
					<button
						type="submit"
						disabled={loading || !input.trim()}
						aria-label={t.send}
						className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full bg-[#3185FA] text-white disabled:opacity-35"
					>
						{loading ? (
							<Loader2 className="h-4 w-4 animate-spin" />
						) : (
							<ArrowUp className="h-4 w-4" />
						)}
					</button>
				</div>
			</form>
		</section>
	);
}
