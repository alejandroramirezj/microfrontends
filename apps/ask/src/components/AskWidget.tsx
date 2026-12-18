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
	links?: RelatedLink[];
	streaming?: boolean;
}

const COPY = {
	es: {
		title: "Pregúntame",
		subtitle: "En primera persona",
		intro: "Pregunta sobre mis proyectos, métricas o cómo trabajo.",
		placeholder: "Escribe tu pregunta...",
		reset: "Reiniciar conversación",
		expand: "Abrir en grande",
		close: "Cerrar",
		stop: "Detener",
		send: "Enviar",
		suggestions: [
			"¿Qué construiste en Clevergy aparte de PM?",
			"Números reales de Recetas Pati",
			"¿Cómo funciona Perretex E-Ink?",
		],
	},
	en: {
		title: "Ask me",
		subtitle: "First-person answers",
		intro: "Ask about my projects, real metrics, or how I work.",
		placeholder: "Ask a question...",
		reset: "Reset conversation",
		expand: "Expand",
		close: "Close",
		stop: "Stop",
		send: "Send",
		suggestions: [
			"What did you build at Clevergy beyond PM?",
			"Real metrics behind Recetas Pati",
			"How does Perretex E-Ink work?",
		],
	},
} as const;

export interface AskWidgetProps {
	apiBaseUrl?: string;
	embedded?: boolean;
	lang?: string;
	placeholder?: string;
	question?: string;
	className?: string;
}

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

export function AskWidget({
	apiBaseUrl = "",
	embedded = false,
	lang,
	placeholder,
	question,
	className,
}: AskWidgetProps) {
	const locale = lang?.toLowerCase().startsWith("en") ? "en" : "es";
	const t = COPY[locale];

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
				let currentEvent = "message";

				while (true) {
					const { done, value } = await reader.read();
					if (done) break;
					buffer += decoder.decode(value, { stream: true });

					const blocks = buffer.split("\n\n");
					buffer = blocks.pop() ?? "";

					for (const block of blocks) {
						let eventName = currentEvent;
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
								links?: RelatedLink[];
							};
							if (eventName === "meta" && payload.links) {
								setMessages((prev) =>
									prev.map((m) =>
										m.id === assistantId ? { ...m, links: payload.links } : m,
									),
								);
							} else if (eventName === "token" && payload.t) {
								setMessages((prev) =>
									prev.map((m) =>
										m.id === assistantId
											? { ...m, content: m.content + payload.t }
											: m,
									),
								);
							}
						} catch {
							// ignore malformed event
						}
						currentEvent = "message";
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
		return (
			<>
				{/* Header */}
				<div className="flex shrink-0 items-center justify-between gap-2 border-b border-[var(--mfe-border,rgba(255,255,255,0.1))] px-4 py-3">
					<div className="flex min-w-0 items-center gap-2.5">
						<div className="relative h-7 w-7 shrink-0">
							<img
								src={AVATAR_URL}
								alt="Alejandro Ramírez"
								className="h-7 w-7 rounded-full object-cover object-top"
							/>
							<span
								className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-[var(--mfe-surface,#141414)] bg-emerald-500"
								aria-hidden="true"
							/>
						</div>
						<div className="min-w-0">
							<h2 className="truncate text-[13px] font-semibold leading-tight tracking-tight text-[var(--mfe-fg,#ffffff)]">
								{t.title}
							</h2>
							<p className="truncate text-[11px] leading-tight text-[var(--mfe-fg-muted,rgba(255,255,255,0.55))]">
								{t.subtitle}
							</p>
						</div>
					</div>

					<div className="flex shrink-0 items-center gap-1">
						{messages.length > 0 && (
							<button
								type="button"
								onClick={handleReset}
								aria-label={t.reset}
								title={t.reset}
								className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-full bg-[var(--mfe-surface-subtle,rgba(255,255,255,0.07))] text-[var(--mfe-fg-muted,rgba(255,255,255,0.55))] transition-colors hover:text-[var(--mfe-fg,#ffffff)]"
							>
								<RotateCcw className="h-3.5 w-3.5" />
							</button>
						)}
						<button
							type="button"
							onClick={() => setExpanded(!isModal)}
							aria-label={isModal ? t.close : t.expand}
							title={isModal ? t.close : t.expand}
							className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-full bg-[var(--mfe-surface-subtle,rgba(255,255,255,0.07))] text-[var(--mfe-fg-muted,rgba(255,255,255,0.55))] transition-colors hover:text-[var(--mfe-fg,#ffffff)]"
						>
							{isModal ? (
								<X className="h-3.5 w-3.5" />
							) : (
								<Maximize2 className="h-3.5 w-3.5" />
							)}
						</button>
					</div>
				</div>

				{/* Messages or Empty State */}
				<div
					ref={isModal ? modalScrollRef : cardScrollRef}
					className="ask-scroll min-h-0 flex-1 overflow-y-auto px-4 py-3.5"
				>
					{messages.length === 0 ? (
						<div className="flex h-full flex-col justify-between gap-3">
							<p className="text-[13px] leading-relaxed text-[var(--mfe-fg-muted,rgba(255,255,255,0.6))]">
								{t.intro}
							</p>

							<div className="flex flex-col gap-1.5">
								{t.suggestions.map((suggestion) => (
									<button
										key={suggestion}
										type="button"
										onClick={() => void sendQuery(suggestion)}
										className={cn(
											"group/chip flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-[12px] leading-snug transition-colors",
											"border border-[var(--mfe-border,rgba(255,255,255,0.1))]",
											"bg-[var(--mfe-surface-subtle,rgba(255,255,255,0.06))] text-[var(--mfe-fg,#ffffff)]/90",
											"hover:border-transparent hover:bg-[var(--mfe-btn-bg,#ffffff)] hover:text-[var(--mfe-btn-fg,#000000)]",
										)}
									>
										<span className="line-clamp-2">{suggestion}</span>
										<ArrowUpRight className="h-3.5 w-3.5 shrink-0 opacity-45 transition-opacity group-hover/chip:opacity-100" />
									</button>
								))}
							</div>
						</div>
					) : (
						<div className="flex flex-col gap-3">
							{messages.map((msg) =>
								msg.role === "user" ? (
									<div key={msg.id} className="flex justify-end">
										<div className="max-w-[85%] rounded-2xl rounded-br-md bg-[var(--mfe-btn-bg,#ffffff)] px-3 py-2 text-[12.5px] leading-snug text-[var(--mfe-btn-fg,#000000)]">
											{msg.content}
										</div>
									</div>
								) : (
									<div key={msg.id} className="flex flex-col gap-2 pr-2">
										<div className="text-[12.5px] leading-[1.55] text-[var(--mfe-fg,#ffffff)]/85">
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

										{!msg.streaming && msg.links && msg.links.length > 0 && (
											<div className="flex flex-wrap gap-1.5 pt-0.5">
												{msg.links.map((link) => (
													<a
														key={link.url}
														href={link.url}
														target="_blank"
														rel="noreferrer"
														className="inline-flex items-center gap-1 rounded-lg border border-[var(--mfe-border,rgba(255,255,255,0.1))] bg-[var(--mfe-surface-subtle,rgba(255,255,255,0.06))] px-2 py-1 text-[11px] font-medium text-[var(--mfe-fg-muted,rgba(255,255,255,0.7))] transition-colors hover:text-[var(--mfe-fg,#ffffff)]"
													>
														<span className="max-w-[160px] truncate">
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
					)}
				</div>

				{/* Input Bar */}
				<form
					onSubmit={handleSubmit}
					className="shrink-0 px-3 pb-3 pt-1.5"
				>
					<div className="flex items-center gap-1.5 rounded-2xl border border-[var(--mfe-border,rgba(255,255,255,0.1))] bg-[var(--mfe-surface-subtle,rgba(255,255,255,0.07))] py-1.5 pl-3 pr-1.5 transition-colors focus-within:border-[var(--mfe-fg-muted,rgba(255,255,255,0.35))]">
						<input
							type="text"
							value={input}
							onChange={(e) => setInput(e.target.value)}
							placeholder={placeholder || t.placeholder}
							maxLength={300}
							className="min-w-0 flex-1 bg-transparent text-[12.5px] text-[var(--mfe-fg,#ffffff)] placeholder:text-[var(--mfe-fg-muted,rgba(255,255,255,0.45))] focus:outline-none"
						/>
						{isStreaming ? (
							<button
								type="button"
								onClick={stopStreaming}
								aria-label={t.stop}
								title={t.stop}
								className="inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-xl bg-[var(--mfe-btn-bg,#ffffff)] text-[var(--mfe-btn-fg,#000000)] transition-opacity hover:opacity-85"
							>
								<Square className="h-3 w-3 fill-current" />
							</button>
						) : (
							<button
								type="submit"
								disabled={!input.trim()}
								aria-label={t.send}
								title={t.send}
								className="inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-xl bg-[var(--mfe-btn-bg,#ffffff)] text-[var(--mfe-btn-fg,#000000)] transition-opacity hover:opacity-85 disabled:cursor-not-allowed disabled:opacity-25"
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
						? "h-full"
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
				className="m-auto h-[min(620px,84dvh)] w-[min(520px,92vw)] overflow-hidden rounded-[24px] border border-[var(--mfe-border,rgba(255,255,255,0.12))] bg-[var(--mfe-surface,#141414)] p-0 text-[var(--mfe-fg,#ffffff)] shadow-2xl backdrop:bg-black/70 backdrop:backdrop-blur-xs"
			>
				<div className="flex h-full w-full flex-col">
					{renderChatBody(true)}
				</div>
			</dialog>
		</>
	);
}
