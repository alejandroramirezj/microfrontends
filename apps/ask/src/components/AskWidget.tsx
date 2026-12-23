import {
	ArrowUp,
	ArrowUpRight,
	Maximize2,
	RotateCcw,
	Square,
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
import { cn } from "../lib/utils";
import { type LiveCard, LiveCardView } from "./LiveCardView";

const AVATAR_URL =
	"https://media.alerami.com/assets/home-intro/intro-1787041643802.webp";

interface RelatedLink {
	title: string;
	url: string;
}

interface Message {
	id: string;
	role: "user" | "assistant";
	content: string;
	card?: LiveCard;
	links?: RelatedLink[];
	streaming?: boolean;
}

const COPY = {
	es: {
		title: "Pregúntame",
		subtitle: "Proyectos, artículos y datos en vivo",
		placeholder: "Pregúntame sobre mis proyectos, artículos o Strava...",
		reset: "Reiniciar conversación",
		expand: "Abrir en grande",
		close: "Cerrar",
		stop: "Detener",
		send: "Enviar",
		row1: [
			"¿qué haces en Clevergy?",
			"¿cuánto llevas corrido este año?",
			"una receta rápida con boniato",
			"¿cuántas visitas tiene Recetas Pati?",
			"¿cómo funciona el marco E-Ink?",
			"¿por qué MDX en vez de Substack?",
		],
		row2: [
			"¿qué es Instinct?",
			"¿cómo hiciste el libro de Wally?",
			"enséñame un perro de Perretex",
			"¿qué es Blurgy?",
			"¿qué fue El Universitaurio?",
			"¿cuánto programas en GitHub?",
		],
	},
	en: {
		title: "Ask me",
		subtitle: "Projects, articles & live data",
		placeholder: "Ask about my projects, articles, or Strava...",
		reset: "Reset conversation",
		expand: "Expand",
		close: "Close",
		stop: "Stop",
		send: "Send",
		row1: [
			"what do you do at Clevergy?",
			"how much have you run this year?",
			"a quick sweet potato recipe",
			"Recetas Pati real traffic",
			"how does the E-Ink frame work?",
			"why MDX instead of Substack?",
		],
		row2: [
			"what is Instinct?",
			"how did you make the Wally book?",
			"show me a dog from Perretex",
			"what is Blurgy?",
			"what was El Universitaurio?",
			"your GitHub activity",
		],
	},
} as const;

export type AskSize = "sm" | "md" | "lg";
export type AskLayout = "card" | "compact" | "full";

export interface AskWidgetProps {
	apiBaseUrl?: string;
	embedded?: boolean;
	layout?: AskLayout;
	size?: AskSize;
	maxHeight?: string;
	embedWidth?: string;
	lang?: string;
	placeholder?: string;
	question?: string;
	className?: string;
}

const SIZE_TOKENS: Record<
	AskSize,
	{
		padX: string;
		avatar: string;
		title: string;
		subtitle: string;
		chip: string;
		bubble: string;
		body: string;
		inputWrap: string;
		inputText: string;
		sendBtn: string;
		defaultMaxH: string;
	}
> = {
	sm: {
		padX: "px-4",
		avatar: "h-7 w-7",
		title: "text-[13px]",
		subtitle: "text-[11px]",
		chip: "px-3 py-1.5 text-[11.5px]",
		bubble: "px-3 py-1.5 text-[12.5px]",
		body: "text-[12.5px] leading-[1.55]",
		inputWrap: "py-1.5 pl-3.5 pr-1.5",
		inputText: "text-[12.5px]",
		sendBtn: "h-7 w-7",
		defaultMaxH: "440px",
	},
	md: {
		padX: "px-4 sm:px-5",
		avatar: "h-8 w-8",
		title: "text-[14px]",
		subtitle: "text-[11.5px]",
		chip: "px-3.5 py-1.5 text-[12px]",
		bubble: "px-3.5 py-2 text-[13.5px]",
		body: "text-[13.5px] leading-[1.6]",
		inputWrap: "py-1.5 pl-4 pr-1.5",
		inputText: "text-[13.5px]",
		sendBtn: "h-8 w-8",
		defaultMaxH: "460px",
	},
	lg: {
		padX: "px-5 sm:px-6",
		avatar: "h-9 w-9",
		title: "text-[15.5px]",
		subtitle: "text-[12px]",
		chip: "px-3.5 py-2 text-[12.5px]",
		bubble: "px-4 py-2 text-[14.5px]",
		body: "text-[14.5px] leading-[1.65]",
		inputWrap: "py-2 pl-4 pr-2",
		inputText: "text-[14.5px]",
		sendBtn: "h-8 w-8",
		defaultMaxH: "580px",
	},
};

function renderMarkdownInline(text: string): ReactNode {
	const lines = text.split("\n");
	return lines.map((rawLine, lineIdx) => {
		const line = rawLine.replace(/^\s*[-*]\s+/, "• ");
		const tokens = line.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
		return (
			<Fragment key={lineIdx}>
				{lineIdx > 0 && <br />}
				{tokens.map((token, idx) => {
					if (token.startsWith("**") && token.endsWith("**") && token.length > 4) {
						return (
							<strong
								key={idx}
								className="font-semibold text-[var(--mfe-fg,#ffffff)]"
							>
								{token.slice(2, -2)}
							</strong>
						);
					}
					if (token.startsWith("`") && token.endsWith("`") && token.length > 2) {
						return (
							<code
								key={idx}
								className="rounded bg-[var(--mfe-surface-subtle,rgba(255,255,255,0.08))] px-1 py-0.5 font-mono text-[11px]"
							>
								{token.slice(1, -1)}
							</code>
						);
					}
					return <Fragment key={idx}>{token}</Fragment>;
				})}
			</Fragment>
		);
	});
}

function MarqueeRow({
	items,
	direction,
	chipClass,
	onPick,
}: {
	items: readonly string[];
	direction: "left" | "right";
	chipClass: string;
	onPick: (q: string) => void;
}) {
	const doubled = [...items, ...items];
	return (
		<div className="ask-marquee-mask w-full overflow-hidden py-0.5">
			<div
				className={
					direction === "left"
						? "ask-marquee-track-left gap-1.5"
						: "ask-marquee-track-right gap-1.5"
				}
			>
				{doubled.map((q, idx) => (
					<button
						key={`${q}-${idx}`}
						type="button"
						onClick={() => onPick(q)}
						className={cn(
							"shrink-0 cursor-pointer whitespace-nowrap rounded-full leading-none transition-colors",
							chipClass,
							"border border-[var(--mfe-border,rgba(255,255,255,0.1))]",
							"bg-[var(--mfe-surface-subtle,rgba(255,255,255,0.05))] text-[var(--mfe-fg-muted,rgba(255,255,255,0.72))]",
							"hover:border-transparent hover:bg-[var(--mfe-btn-bg,#ffffff)] hover:text-[var(--mfe-btn-fg,#000000)]",
						)}
					>
						{q}
					</button>
				))}
			</div>
		</div>
	);
}

export function AskWidget({
	apiBaseUrl = "",
	embedded = false,
	layout = "card",
	size,
	maxHeight,
	embedWidth,
	lang,
	placeholder,
	question,
	className,
}: AskWidgetProps) {
	const locale = lang?.toLowerCase().startsWith("en") ? "en" : "es";
	const t = COPY[locale];
	const isCompact = layout === "compact";
	const resolvedSize: AskSize =
		size ?? (layout === "full" ? "lg" : layout === "compact" ? "md" : "sm");
	const sz = SIZE_TOKENS[resolvedSize];
	const resolvedMaxHeight =
		maxHeight === "none" ? undefined : maxHeight || sz.defaultMaxH;

	const [messages, setMessages] = useState<Message[]>([]);
	const [input, setInput] = useState("");
	const [isStreaming, setIsStreaming] = useState(false);
	const [expanded, setExpanded] = useState(false);

	const abortRef = useRef<AbortController | null>(null);
	const cardScrollRef = useRef<HTMLDivElement | null>(null);
	const modalScrollRef = useRef<HTMLDivElement | null>(null);
	const dialogRef = useRef<HTMLDialogElement | null>(null);
	const initialQuestionSent = useRef<string | null>(null);

	const normalizedBase = apiBaseUrl.replace(/\/+$/, "");

	useEffect(() => {
		const el = expanded ? modalScrollRef.current : cardScrollRef.current;
		if (el) {
			el.scrollTop = el.scrollHeight;
		}
	}, [messages, expanded]);

	useEffect(() => {
		const dialog = dialogRef.current;
		if (!dialog) return;
		if (expanded && !dialog.open) {
			dialog.showModal();
		} else if (!expanded && dialog.open) {
			dialog.close();
		}
	}, [expanded]);

	const stopStreaming = useCallback(() => {
		abortRef.current?.abort();
		abortRef.current = null;
		setIsStreaming(false);
		setMessages((prev) =>
			prev.map((m) => (m.streaming ? { ...m, streaming: false } : m)),
		);
	}, []);

	const sendQuery = useCallback(
		async (rawText: string) => {
			const text = rawText.trim();
			if (!text || isStreaming) return;

			abortRef.current?.abort();
			const controller = new AbortController();
			abortRef.current = controller;

			const userMsg: Message = {
				id: `u-${Date.now()}`,
				role: "user",
				content: text,
			};
			const assistantId = `a-${Date.now() + 1}`;
			const assistantMsg: Message = {
				id: assistantId,
				role: "assistant",
				content: "",
				streaming: true,
			};

			const historyPayload = messages.slice(-4).map((m) => ({
				role: m.role,
				content: m.content,
			}));

			setMessages((prev) => [...prev, userMsg, assistantMsg]);
			setInput("");
			setIsStreaming(true);

			try {
				const res = await fetch(`${normalizedBase}/api/ask`, {
					method: "POST",
					headers: { "Content-Type": "application/json" },
					body: JSON.stringify({
						query: text,
						lang: locale,
						history: historyPayload,
					}),
					signal: controller.signal,
				});

				if (!res.ok || !res.body) {
					throw new Error(`HTTP ${res.status}`);
				}

				const reader = res.body.getReader();
				const decoder = new TextDecoder();
				let buffer = "";

				while (true) {
					const { done, value } = await reader.read();
					if (done) break;
					buffer += decoder.decode(value, { stream: true });

					const blocks = buffer.split("\n\n");
					buffer = blocks.pop() ?? "";

					for (const block of blocks) {
						let eventName = "message";
						let dataStr = "";
						for (const line of block.split("\n")) {
							if (line.startsWith("event:")) {
								eventName = line.slice(6).trim();
							} else if (line.startsWith("data:")) {
								dataStr += line.slice(5).trim();
							}
						}
						if (!dataStr) continue;

						try {
							const payload = JSON.parse(dataStr) as {
								t?: string;
								card?: LiveCard;
								links?: RelatedLink[];
							};
							if (eventName === "meta") {
								setMessages((prev) =>
									prev.map((m) =>
										m.id === assistantId
											? {
													...m,
													card: payload.card ?? m.card,
													links: payload.links ?? m.links,
												}
											: m,
									),
								);
							} else if (
								eventName === "token" &&
								payload.t !== undefined &&
								payload.t !== null
							) {
								const chunk = String(payload.t);
								setMessages((prev) =>
									prev.map((m) =>
										m.id === assistantId
											? { ...m, content: m.content + chunk }
											: m,
									),
								);
							}
						} catch {
							// ignore malformed SSE chunk
						}
					}
				}
			} catch (err) {
				if ((err as Error).name !== "AbortError") {
					setMessages((prev) =>
						prev.map((m) =>
							m.id === assistantId
								? {
										...m,
										content:
											m.content ||
											(locale === "en"
												? "Couldn't reach the edge worker right now. Try again or visit alerami.com."
												: "No pude conectar ahora mismo. Prueba de nuevo o pásate por alerami.com."),
									}
								: m,
						),
					);
				}
			} finally {
				setMessages((prev) =>
					prev.map((m) =>
						m.id === assistantId ? { ...m, streaming: false } : m,
					),
				);
				setIsStreaming(false);
				abortRef.current = null;
			}
		},
		[isStreaming, locale, messages, normalizedBase],
	);

	useEffect(() => {
		const q = question?.trim();
		if (q && initialQuestionSent.current !== q) {
			initialQuestionSent.current = q;
			void sendQuery(q);
		}
	}, [question, sendQuery]);

	function handleSubmit(e: FormEvent) {
		e.preventDefault();
		void sendQuery(input);
	}

	function handleReset() {
		stopStreaming();
		setMessages([]);
		setInput("");
	}

	function renderChatBody(isModal: boolean) {
		const hasMessages = messages.length > 0;

		return (
			<>
				{/* Header */}
				<div
					className={cn(
						"flex shrink-0 items-center justify-between gap-2",
						sz.padX,
						hasMessages &&
							"border-b border-[var(--mfe-border,rgba(255,255,255,0.1))] pb-2.5",
						!hasMessages && "pb-1.5",
						embedded && !isModal && layout === "card" ? "pt-6" : "pt-4",
					)}
				>
					<div className="flex min-w-0 items-center gap-2.5">
						<img
							src={AVATAR_URL}
							alt="Alejandro Ramírez"
							className={cn(
								"shrink-0 rounded-full object-cover object-top",
								sz.avatar,
							)}
						/>
						<div className="min-w-0">
							<h2
								className={cn(
									"truncate font-semibold leading-tight tracking-tight text-[var(--mfe-fg,#ffffff)]",
									sz.title,
								)}
							>
								{t.title}
							</h2>
							<p
								className={cn(
									"truncate leading-tight text-[var(--mfe-fg-muted,rgba(255,255,255,0.55))]",
									sz.subtitle,
								)}
							>
								{t.subtitle}
							</p>
						</div>
					</div>

					<div className="flex shrink-0 items-center gap-1.5">
						{hasMessages && (
							<button
								type="button"
								onClick={handleReset}
								aria-label={t.reset}
								title={t.reset}
								className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border border-[var(--mfe-border,rgba(255,255,255,0.1))] bg-[var(--mfe-surface-subtle,rgba(255,255,255,0.06))] text-[var(--mfe-fg-muted,rgba(255,255,255,0.6))] transition-colors hover:text-[var(--mfe-fg,#ffffff)]"
							>
								<RotateCcw className="h-3.5 w-3.5" />
							</button>
						)}
						<button
							type="button"
							onClick={() => setExpanded(!isModal)}
							aria-label={isModal ? t.close : t.expand}
							title={isModal ? t.close : t.expand}
							className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border border-[var(--mfe-border,rgba(255,255,255,0.1))] bg-[var(--mfe-surface-subtle,rgba(255,255,255,0.06))] text-[var(--mfe-fg-muted,rgba(255,255,255,0.6))] transition-colors hover:text-[var(--mfe-fg,#ffffff)]"
						>
							{isModal ? (
								<X className="h-3.5 w-3.5" />
							) : (
								<Maximize2 className="h-3.5 w-3.5" />
							)}
						</button>
					</div>
				</div>

				{/* Messages or Smooth Marquee Suggestions */}
				{hasMessages ? (
					<div
						ref={isModal ? modalScrollRef : cardScrollRef}
						style={
							isCompact && !isModal && resolvedMaxHeight
								? { maxHeight: resolvedMaxHeight }
								: undefined
						}
						className={cn(
							"ask-scroll min-h-0 flex-1 overflow-y-auto py-3.5 transition-all duration-200",
							sz.padX,
						)}
					>
						<div className="flex flex-col gap-3">
							{messages.map((msg) =>
								msg.role === "user" ? (
									<div key={msg.id} className="flex justify-end">
										<div
											className={cn(
												"max-w-[85%] rounded-2xl rounded-br-md bg-[var(--mfe-btn-bg,#ffffff)] font-medium leading-snug text-[var(--mfe-btn-fg,#000000)]",
												sz.bubble,
											)}
										>
											{msg.content}
										</div>
									</div>
								) : (
									<div key={msg.id} className="flex flex-col gap-2.5">
										<div
											className={cn(
												"text-[var(--mfe-fg,#ffffff)]/85",
												sz.body,
											)}
										>
											{msg.content ? (
												renderMarkdownInline(msg.content)
											) : (
												<span className="inline-flex items-center gap-1 text-[var(--mfe-fg-muted,rgba(255,255,255,0.5))]">
													<span className="h-1.5 w-1.5 animate-pulse rounded-full bg-current" />
													<span className="h-1.5 w-1.5 animate-pulse rounded-full bg-current [animation-delay:150ms]" />
													<span className="h-1.5 w-1.5 animate-pulse rounded-full bg-current [animation-delay:300ms]" />
												</span>
											)}
											{msg.streaming && msg.content && (
												<span
													className="ml-0.5 inline-block h-3.5 w-[2px] animate-pulse bg-[var(--mfe-fg,#ffffff)] align-middle opacity-70"
													aria-hidden="true"
												/>
											)}
										</div>

										{msg.card && (
											<LiveCardView
												card={msg.card}
												lang={locale}
												size={isModal ? "lg" : resolvedSize}
												embedWidth={embedWidth}
											/>
										)}

										{!msg.streaming &&
											!msg.card &&
											msg.links &&
											msg.links.length > 0 && (
												<div className="flex flex-wrap gap-1.5 pt-0.5">
													{msg.links.map((link) => (
														<a
															key={link.url}
															href={link.url}
															target="_blank"
															rel="noreferrer"
															className="inline-flex items-center gap-1 rounded-full border border-[var(--mfe-border,rgba(255,255,255,0.1))] bg-[var(--mfe-surface-subtle,rgba(255,255,255,0.06))] px-2.5 py-1 text-[11px] font-medium text-[var(--mfe-fg-muted,rgba(255,255,255,0.7))] transition-colors hover:text-[var(--mfe-fg,#ffffff)]"
														>
															<span className="max-w-[180px] truncate">
																{link.title}
															</span>
															<ArrowUpRight className="h-3 w-3 shrink-0" />
														</a>
													))}
												</div>
											)}
									</div>
								),
							)}
						</div>
					</div>
				) : (
					<div
						className={cn(
							"flex flex-col justify-end gap-1.5 overflow-hidden",
							isCompact && !isModal ? "py-2" : "min-h-0 flex-1 py-3",
						)}
					>
						<MarqueeRow
							items={t.row1}
							direction="left"
							chipClass={sz.chip}
							onPick={(q) => void sendQuery(q)}
						/>
						{(!isCompact || isModal) && (
							<MarqueeRow
								items={t.row2}
								direction="right"
								chipClass={sz.chip}
								onPick={(q) => void sendQuery(q)}
							/>
						)}
					</div>
				)}

				{/* Input Bar */}
				<form
					onSubmit={handleSubmit}
					className={cn("shrink-0 pb-3.5 pt-1.5", sz.padX)}
				>
					<div
						className={cn(
							"flex items-center gap-1.5 rounded-full border border-[var(--mfe-border,rgba(255,255,255,0.12))] bg-[var(--mfe-surface-subtle,rgba(255,255,255,0.06))] transition-colors focus-within:border-[var(--mfe-fg-muted,rgba(255,255,255,0.35))]",
							sz.inputWrap,
						)}
					>
						<input
							type="text"
							value={input}
							onChange={(e) => setInput(e.target.value)}
							placeholder={placeholder || t.placeholder}
							maxLength={300}
							className={cn(
								"min-w-0 flex-1 bg-transparent text-[var(--mfe-fg,#ffffff)] placeholder:text-[var(--mfe-fg-muted,rgba(255,255,255,0.45))] focus:outline-none",
								sz.inputText,
							)}
						/>
						{isStreaming ? (
							<button
								type="button"
								onClick={stopStreaming}
								aria-label={t.stop}
								title={t.stop}
								className={cn(
									"inline-flex shrink-0 cursor-pointer items-center justify-center rounded-full bg-[var(--mfe-btn-bg,#ffffff)] text-[var(--mfe-btn-fg,#000000)] transition-opacity hover:opacity-85",
									sz.sendBtn,
								)}
							>
								<Square className="h-3 w-3 fill-current" />
							</button>
						) : (
							<button
								type="submit"
								disabled={!input.trim()}
								aria-label={t.send}
								title={t.send}
								className={cn(
									"inline-flex shrink-0 cursor-pointer items-center justify-center rounded-full bg-[var(--mfe-btn-bg,#ffffff)] text-[var(--mfe-btn-fg,#000000)] transition-opacity hover:opacity-85 disabled:cursor-not-allowed disabled:opacity-25",
									sz.sendBtn,
								)}
							>
								<ArrowUp className="h-3.5 w-3.5" />
							</button>
						)}
					</div>
				</form>
			</>
		);
	}

	return (
		<>
			<section
				className={cn(
					"relative flex w-full flex-col overflow-hidden",
					"bg-[var(--mfe-surface,#141414)] text-[var(--mfe-fg,#ffffff)]",
					embedded
						? isCompact
							? "h-auto"
							: "h-full"
						: "aspect-[4/5] max-w-[360px] rounded-[24px] border border-[var(--mfe-border,rgba(255,255,255,0.1))]",
					className,
				)}
			>
				{renderChatBody(false)}
			</section>

			<dialog
				ref={dialogRef}
				onCancel={(e) => {
					e.preventDefault();
					setExpanded(false);
				}}
				onClick={(e) => {
					if (e.target === dialogRef.current) setExpanded(false);
				}}
				className="m-auto h-[min(640px,86dvh)] w-[min(520px,92vw)] overflow-hidden rounded-[24px] border border-[var(--mfe-border,rgba(255,255,255,0.12))] bg-[var(--mfe-surface,#141414)] p-0 text-[var(--mfe-fg,#ffffff)] shadow-2xl backdrop:bg-black/70 backdrop:backdrop-blur-xs"
			>
				<div className="flex h-full w-full flex-col">{renderChatBody(true)}</div>
			</dialog>
		</>
	);
}
