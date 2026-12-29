import {
	ArrowUp,
	ArrowUpRight,
	BusFront,
	Calendar,
	Check,
	Clock,
	Copy,
	LayoutGrid,
	List,
	Loader2,
	MessageSquare,
	Minus,
	Plane,
	Plus,
	RotateCcw,
	Snowflake,
	Sparkles,
	Ticket,
	Users,
} from "lucide-react";
import {
	Fragment,
	type FormEvent,
	type ReactNode,
	useCallback,
	useEffect,
	useMemo,
	useRef,
	useState,
} from "react";
import { COPY } from "../lib/copy";
import { computeLiveCost, DEFAULT_COST_TOGGLES } from "../lib/cost";
import { countryFlag, formatCountryBadge } from "../lib/country";
import { formatTravelDuration } from "../lib/duration";
import { fetchResortPhotos } from "../lib/gallery";
import { ensureMaplibreWorker } from "../lib/mapRuntime";
import { formatEur } from "../lib/money";
import { stripRawUrls } from "../lib/sanitize";
import { freshSnowForecastStat } from "../lib/snowStat";
import { readChatSse } from "../lib/sse";
import { cn } from "../lib/utils";
import type {
	CatalogResortSummary,
	ChatApiResponse,
	ChatMessage,
	CostToggles,
	TripOptionCard,
	TripState,
} from "../types";
import { ResortGalleryCard } from "./ResortGalleryCard";
import { ResortListView } from "./ResortListView";
import { ResortScorecard } from "./ResortScorecard";
import { UnifiedMapCard } from "./UnifiedMapCard";

export interface TripPlannerProps {
	apiBaseUrl?: string;
	embedded?: boolean;
	lang?: string;
	prompt?: string;
	className?: string;
}

const GATEWAY_AIRPORTS = ["INN", "GVA", "MXP", "CMF", "GNB", "VCE"] as const;

function SkiGearIcon({ className }: { className?: string }) {
	return (
		<svg
			viewBox="0 0 24 24"
			fill="none"
			stroke="currentColor"
			strokeWidth="2"
			strokeLinecap="round"
			strokeLinejoin="round"
			className={className}
			aria-hidden="true"
		>
			<path d="M5 3l14 18" />
			<path d="M19 3L5 21" />
			<path d="M7 3h3" />
			<path d="M14 3h3" />
		</svg>
	);
}

function renderBold(text: string): ReactNode {
	const parts = text.split(/(\*\*[^*]+\*\*)/g);
	return parts.map((part, idx) => {
		if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
			return (
				<strong key={idx} className="font-semibold text-slate-900">
					{part.slice(2, -2)}
				</strong>
			);
		}
		return <Fragment key={idx}>{part}</Fragment>;
	});
}

function buildInitialSummary(
	trips: TripOptionCard[],
	lang: "es" | "en",
): string | null {
	const first = trips[0];
	if (!first) return null;
	const second = trips[1];
	const transferFirst = formatTravelDuration(first.transfer.durationMinutes);
	const snowSecond = second?.snow.snow7dCm ?? 0;
	const snowFirst = first.snow.snow7dCm ?? 0;

	if (lang === "en") {
		const contrast =
			second && snowSecond > snowFirst
				? `, while **${second.resortName}** has ${snowSecond} cm forecast snow.`
				: ".";
		return `**${first.resortName}** leads for ${first.groupSize} people (${first.skiDays} days from ${first.airportCode}) with a ${transferFirst} transfer${contrast}`;
	}
	const contrast =
		second && snowSecond > snowFirst
			? `, aunque **${second.resortName}** suma ${snowSecond} cm de nieve prevista.`
			: ".";
	return `**${first.resortName}** lidera para ${first.groupSize} pers. (${first.skiDays} días desde ${first.airportCode}) con ${transferFirst} de transfer${contrast}`;
}

function buildWhatsappSummary(params: {
	trip: TripOptionCard;
	perPersonEur: number | null;
	groupTotalEur: number | null;
	lang: "es" | "en";
}): string {
	const { trip, perPersonEur, groupTotalEur, lang } = params;
	const flag = countryFlag(trip.country);
	const transfer = formatTravelDuration(trip.transfer.durationMinutes);
	const pp = perPersonEur !== null ? formatEur(perPersonEur, lang) : "—";
	const total = groupTotalEur !== null ? formatEur(groupTotalEur, lang) : "—";
	if (lang === "en") {
		return [
			`${flag} ${trip.resortName} (${trip.country})`,
			`💰 ${pp}/person · Total (${trip.groupSize} people): ${total}`,
			`🚐 ${transfer} transfer from ${trip.airportCode} · ⛷️ ${trip.pisteKm || 0} km pistes`,
			`🔗 ${trip.transfer.bookingUrl}`,
		].join("\n");
	}
	return [
		`${flag} ${trip.resortName} (${trip.country})`,
		`💰 ${pp}/persona · Total (${trip.groupSize} pers.): ${total}`,
		`🚐 ${transfer} de transfer desde ${trip.airportCode} · ⛷️ ${trip.pisteKm || 0} km de pistas`,
		`🔗 ${trip.transfer.bookingUrl}`,
	].join("\n");
}

function CostServiceRow({
	checked,
	onToggle,
	icon,
	label,
	sublabel,
	price,
}: {
	checked: boolean;
	onToggle: () => void;
	icon: ReactNode;
	label: string;
	sublabel?: string | null;
	price: string;
}) {
	return (
		<button
			type="button"
			role="switch"
			aria-checked={checked}
			onClick={onToggle}
			className={cn(
				"flex w-full items-center justify-between gap-2.5 rounded-xl border px-2.5 py-2 text-left transition-all",
				checked
					? "border-blue-100 bg-blue-50/40 text-slate-900"
					: "border-slate-100 bg-white text-slate-400 hover:border-slate-200 hover:bg-slate-50",
			)}
		>
			<span className="flex min-w-0 items-center gap-2">
				<span
					className={cn(
						"flex h-7 w-7 shrink-0 items-center justify-center rounded-lg transition-colors",
						checked
							? "bg-[#3185FA] text-white"
							: "bg-slate-100 text-slate-400",
					)}
				>
					{icon}
				</span>
				<span className="min-w-0">
					<span className="block truncate text-[12.5px] font-semibold leading-tight">
						{label}
					</span>
					{sublabel && (
						<span className="mt-0.5 block truncate text-[10.5px] text-slate-500">
							{sublabel}
						</span>
					)}
				</span>
			</span>
			<span
				className={cn(
					"shrink-0 text-[12.5px] font-semibold tabular-nums",
					checked ? "text-slate-900" : "text-slate-400 line-through",
				)}
			>
				{price}
			</span>
		</button>
	);
}

export function TripPlanner({
	apiBaseUrl = "",
	lang,
	prompt,
	className,
}: TripPlannerProps) {
	const locale: "es" | "en" = lang?.toLowerCase().startsWith("es")
		? "es"
		: lang?.toLowerCase().startsWith("en")
			? "en"
			: "en";
	const t = COPY[locale];
	const base = apiBaseUrl.replace(/\/+$/, "");

	const [input, setInput] = useState("");
	const [messages, setMessages] = useState<ChatMessage[]>([]);
	const [historyOpen, setHistoryOpen] = useState(false);
	const [trips, setTrips] = useState<TripOptionCard[]>([]);
	const [selectedId, setSelectedId] = useState<string | null>(null);
	const [tripState, setTripState] = useState<TripState>({});
	const [viewMode, setViewMode] = useState<"detail" | "list">("detail");
	const [catalog, setCatalog] = useState<CatalogResortSummary[]>([]);
	const [catalogLoading, setCatalogLoading] = useState(false);
	const [sessionId, setSessionId] = useState(() =>
		typeof crypto !== "undefined" && crypto.randomUUID
			? crypto.randomUUID().slice(0, 12)
			: `a2a-${Date.now().toString(36)}`,
	);
	const [loading, setLoading] = useState(false);
	const [progressLabel, setProgressLabel] = useState<string | null>(null);
	const [quickReplies, setQuickReplies] = useState<string[]>([]);
	const [editorOpen, setEditorOpen] = useState(false);
	const [draftPeople, setDraftPeople] = useState(4);
	const [draftDays, setDraftDays] = useState(4);
	const [draftAirport, setDraftAirport] = useState("INN");
	const [copied, setCopied] = useState(false);
	const [toggles, setToggles] = useState<CostToggles>(DEFAULT_COST_TOGGLES);
	const tripStateRef = useRef(tripState);
	tripStateRef.current = tripState;
	const initialPromptSentRef = useRef<string | null>(null);
	const catalogFetchedRef = useRef(false);

	const selected = useMemo(
		() => trips.find((trip) => trip.resortId === selectedId) || trips[0] || null,
		[trips, selectedId],
	);
	const cost = selected ? computeLiveCost(selected, toggles) : null;
	const initialSummary = useMemo(
		() => buildInitialSummary(trips, locale),
		[locale, trips],
	);
	const latestAssistant = useMemo(() => {
		for (let i = messages.length - 1; i >= 0; i--) {
			if (messages[i].role === "assistant") return messages[i];
		}
		return null;
	}, [messages]);

	useEffect(() => {
		if (!selected) return;
		setDraftPeople(selected.groupSize || 4);
		setDraftDays(selected.skiDays || 4);
		setDraftAirport(selected.airportCode || "INN");
	}, [selected]);

	useEffect(() => {
		void ensureMaplibreWorker().catch(() => undefined);
	}, []);

	useEffect(() => {
		if (catalogFetchedRef.current) return;
		const timer = window.setTimeout(() => {
			if (catalogFetchedRef.current) return;
			catalogFetchedRef.current = true;
			void fetch(`${base}/api/resorts/catalog?lang=${locale}`)
				.then((r) =>
					r.ok
						? (r.json() as Promise<{ resorts?: CatalogResortSummary[] }>)
						: null,
				)
				.then((data) => {
					if (data && Array.isArray(data.resorts)) setCatalog(data.resorts);
					else catalogFetchedRef.current = false;
				})
				.catch(() => {
					catalogFetchedRef.current = false;
				});
		}, 1200);
		return () => window.clearTimeout(timer);
	}, [base, locale]);

	useEffect(() => {
		if (viewMode !== "list" || catalogFetchedRef.current) return;
		catalogFetchedRef.current = true;
		let cancelled = false;
		setCatalogLoading(true);
		(async () => {
			try {
				const res = await fetch(`${base}/api/resorts/catalog?lang=${locale}`);
				if (!res.ok) {
					catalogFetchedRef.current = false;
					return;
				}
				const data = (await res.json()) as { resorts?: CatalogResortSummary[] };
				if (!cancelled && Array.isArray(data.resorts)) {
					setCatalog(data.resorts);
				}
			} catch {
				catalogFetchedRef.current = false;
			} finally {
				if (!cancelled) setCatalogLoading(false);
			}
		})();
		return () => {
			cancelled = true;
		};
	}, [base, locale, viewMode]);

	const sendQuery = useCallback(
		async (rawText: string) => {
			const q = rawText.trim();
			if (!q || loading) return;
			const userMsg: ChatMessage = {
				id: `u-${Date.now()}`,
				role: "user",
				content: q,
			};
			const assistantId = `a-${Date.now() + 1}`;
			setMessages((prev) => [
				...prev,
				userMsg,
				{ id: assistantId, role: "assistant", content: "", loading: true },
			]);
			setInput("");
			setEditorOpen(false);
			setLoading(true);
			setProgressLabel(null);
			try {
				const res = await fetch(`${base}/api/chat?stream=1`, {
					method: "POST",
					headers: {
						"Content-Type": "application/json",
						Accept: "text/event-stream",
					},
					body: JSON.stringify({
						query: q,
						lang: locale,
						sessionId,
						history: messages
							.filter((m) => !m.loading && !m.error)
							.slice(-6)
							.map((m) => ({ role: m.role, content: m.content })),
						tripState: tripStateRef.current,
					}),
				});
				if (!res.ok) throw new Error(t.error);
				const contentType = res.headers.get("Content-Type") || "";
				const data =
					contentType.includes("text/event-stream") && res.body
						? await readChatSse(
								res,
								(ev) => {
									if (ev.message) setProgressLabel(ev.message);
								},
								locale,
							)
						: ((await res.json()) as ChatApiResponse);
				if (data.tripState) setTripState(data.tripState);
				if (data.sessionId) setSessionId(data.sessionId);
				if (Array.isArray(data.quickReplies) && data.quickReplies.length > 0) {
					setQuickReplies(data.quickReplies);
				}
				if (data.trips?.length) {
					setTrips(data.trips);
					setSelectedId(data.recommendedId || data.trips[0]?.resortId || null);
					setViewMode("detail");
					for (const trip of data.trips.slice(0, 3)) {
						void fetchResortPhotos({
							apiBaseUrl: base,
							resort: trip.resortName,
							country: trip.country,
							slug: trip.resortId,
						});
					}
				}
				setMessages((prev) =>
					prev.map((m) =>
						m.id === assistantId
							? { ...m, content: stripRawUrls(data.message), loading: false }
							: m,
					),
				);
			} catch {
				setMessages((prev) =>
					prev.map((m) =>
						m.id === assistantId
							? { ...m, content: t.error, loading: false, error: true }
							: m,
					),
				);
			} finally {
				setLoading(false);
				setProgressLabel(null);
			}
		},
		[base, loading, locale, messages, sessionId, t.error],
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
		setTrips([]);
		setSelectedId(null);
		setTripState({});
		setQuickReplies([]);
		setHistoryOpen(false);
		setEditorOpen(false);
		setViewMode("detail");
		setInput("");
	}

	function applyQuickTripEdit() {
		const query =
			locale === "en"
				? `${draftPeople} people, ${draftDays} ski days flying into ${draftAirport}`
				: `${draftPeople} personas, ${draftDays} días de esquí llegando a ${draftAirport}`;
		void sendQuery(query);
	}

	async function handleCopyWhatsapp() {
		if (!selected) return;
		const text = buildWhatsappSummary({
			trip: selected,
			perPersonEur: cost?.perPersonEur ?? null,
			groupTotalEur: cost?.groupTotalEur ?? null,
			lang: locale,
		});
		try {
			await navigator.clipboard.writeText(text);
			setCopied(true);
			window.setTimeout(() => setCopied(false), 2000);
		} catch {
			// clipboard may be blocked in insecure contexts
		}
	}

	function selectResort(id: string) {
		setSelectedId(id);
		setViewMode("detail");
	}

	function handleSelectCatalogResort(resort: CatalogResortSummary) {
		const existing = trips.find(
			(item) =>
				item.resortId === resort.id ||
				item.resortName.toLowerCase() === resort.name.toLowerCase(),
		);
		if (existing) {
			setSelectedId(existing.resortId);
			setViewMode("detail");
			return;
		}
		setViewMode("detail");
		void sendQuery(
			locale === "en"
				? `Quote ${resort.name} for our trip`
				: `Cotiza ${resort.name} para nuestro viaje`,
		);
	}

	const snowStat = selected
		? freshSnowForecastStat(selected.snow.snow7dCm, locale)
		: null;
	const hasCandidates = trips.length > 0;
	const isChatFirstStage = !hasCandidates && viewMode === "detail";
	const activeSuggestions =
		quickReplies.length > 0
			? quickReplies
			: hasCandidates
				? t.followUps
				: t.examples;
	const bannerText = latestAssistant?.loading
		? progressLabel || t.liveStatus
		: latestAssistant?.content || initialSummary;

	return (
		<section
			className={cn(
				"w-full bg-[#F8FAFC] text-[#0F172A]",
				className,
			)}
		>
			<div className="mx-auto flex w-full max-w-[1360px] flex-col gap-3 p-3.5 sm:p-4">
				{isChatFirstStage ? (
					/* STATE 1 & 2: CHAT-FIRST CONVERSATIONAL STAGE (before candidates are revealed) */
					<>
						<div
							data-mf="chat-stage"
							className="mx-auto w-full max-w-[820px] rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs sm:p-6"
						>
							<div className="flex flex-wrap items-center justify-between gap-2">
								<div className="flex items-center gap-2">
									<span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#3185FA] text-white">
										<Sparkles className="h-3.5 w-3.5" />
									</span>
									<p className="text-[16px] font-bold tracking-tight text-slate-900">
										{t.title}
									</p>
									<span className="hidden items-center gap-1.5 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700 sm:inline-flex">
										<span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
										{t.liveStatus}
									</span>
								</div>

								<button
									type="button"
									onClick={() => setViewMode("list")}
									className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11.5px] font-medium text-slate-700 transition-colors hover:border-[#3185FA] hover:bg-white hover:text-slate-950"
								>
									<List className="h-3.5 w-3.5 text-[#3185FA]" />
									<span>
										{t.viewList} ({catalog.length || 20})
									</span>
								</button>
							</div>

							<p className="mt-2.5 text-[13.5px] leading-relaxed text-slate-600">
								{t.welcome}
							</p>

							{messages.length > 0 && (
								<div className="alps-scroll mt-4 max-h-56 space-y-2.5 overflow-y-auto rounded-xl border border-slate-100 bg-slate-50/80 p-3">
									{messages.map((msg) => (
										<div
											key={msg.id}
											className={msg.role === "user" ? "flex justify-end" : ""}
										>
											<div
												className={
													msg.role === "user"
														? "max-w-[85%] rounded-2xl rounded-br-sm bg-slate-900 px-3.5 py-2 text-[13px] text-white"
														: "max-w-[92%] rounded-2xl rounded-bl-sm border border-slate-200 bg-white px-3.5 py-2 text-[13px] leading-relaxed text-slate-700"
												}
											>
												{msg.loading ? (
													<span className="inline-flex items-center gap-2 text-slate-500">
														<Loader2 className="h-3.5 w-3.5 animate-spin text-[#3185FA]" />
														{progressLabel || t.liveStatus}
													</span>
												) : (
													renderBold(msg.content)
												)}
											</div>
										</div>
									))}
								</div>
							)}

							<form onSubmit={handleSubmit} className="mt-4 space-y-3">
								<div className="flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50/70 py-1.5 pl-4 pr-1.5 transition-all focus-within:border-[#3185FA] focus-within:bg-white focus-within:ring-2 focus-within:ring-[#3185FA]/15">
									<input
										value={input}
										onChange={(e) => setInput(e.target.value)}
										placeholder={t.placeholder}
										className="min-w-0 flex-1 bg-transparent text-[13.5px] text-slate-900 outline-none placeholder:text-slate-400"
									/>
									<button
										type="submit"
										disabled={loading || !input.trim()}
										aria-label={t.send}
										className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#3185FA] text-white transition-colors hover:bg-[#2563EB] disabled:opacity-35"
									>
										{loading ? (
											<Loader2 className="h-4 w-4 animate-spin" />
										) : (
											<ArrowUp className="h-4 w-4" />
										)}
									</button>
								</div>

								<div className="flex flex-wrap items-center gap-1.5">
									{activeSuggestions.map((example) => (
										<button
											key={example}
											type="button"
											disabled={loading}
											onClick={() => void sendQuery(example)}
											className="rounded-full border border-slate-200 bg-white px-3 py-1 text-[11.5px] text-slate-700 transition-colors hover:border-[#3185FA] hover:bg-blue-50/40 hover:text-slate-950 disabled:opacity-50"
										>
											{example}
										</button>
									))}
									{messages.length === 0 && (
										<button
											type="button"
											disabled={loading}
											onClick={() =>
												void sendQuery(
													locale === "en" ? "Help me choose" : "Ayúdame a elegir",
												)
											}
											className="rounded-full bg-slate-900 px-3 py-1 text-[11.5px] font-medium text-white transition-colors hover:bg-slate-800 disabled:opacity-50"
										>
											{t.help}
										</button>
									)}
								</div>
							</form>
						</div>

						{loading && (
							<div className="space-y-3 animate-pulse">
								<div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
									{[0, 1, 2].map((i) => (
										<div
											key={i}
											className="h-[72px] rounded-xl border border-slate-200 bg-white"
										/>
									))}
								</div>
								<div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
									<div className="h-[340px] rounded-2xl border border-slate-200 bg-white" />
									<div className="h-[340px] rounded-2xl border border-slate-200 bg-white" />
									<div className="h-[340px] rounded-2xl border border-slate-200 bg-white" />
								</div>
							</div>
						)}
					</>
				) : (
					<>
				{/* 1. COMPACT TOP COMMAND BAR (always visible at 0px scroll once candidates are revealed or in list mode) */}
				<div className="rounded-2xl border border-slate-200 bg-white p-3 shadow-2xs">
					<div className="flex flex-wrap items-center justify-between gap-2">
						<div className="flex flex-wrap items-center gap-2">
							<p className="text-[15px] font-bold tracking-tight text-slate-900">
								{t.title}
							</p>

							{selected && (
								<div className="flex flex-wrap items-center gap-1.5 text-[11px] font-medium text-slate-600">
									<button
										type="button"
										onClick={() => setEditorOpen((v) => !v)}
										className={cn(
											"inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 transition-colors",
											editorOpen
												? "border-[#3185FA] bg-blue-50 text-[#1D4ED8]"
												: "border-slate-200 bg-slate-50 hover:border-[#3185FA]",
										)}
									>
										<Users className="h-3 w-3 text-[#3185FA]" />
										{selected.groupSize} {t.people}
									</button>
									<button
										type="button"
										onClick={() => setEditorOpen((v) => !v)}
										className={cn(
											"inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 transition-colors",
											editorOpen
												? "border-[#3185FA] bg-blue-50 text-[#1D4ED8]"
												: "border-slate-200 bg-slate-50 hover:border-[#3185FA]",
										)}
									>
										<Calendar className="h-3 w-3 text-[#3185FA]" />
										{selected.skiDays} {t.tripContextDays}
									</button>
									<button
										type="button"
										onClick={() => setEditorOpen((v) => !v)}
										className={cn(
											"inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 transition-colors",
											editorOpen
												? "border-[#3185FA] bg-blue-50 text-[#1D4ED8]"
												: "border-slate-200 bg-slate-50 hover:border-[#3185FA]",
										)}
									>
										<Plane className="h-3 w-3 text-[#3185FA]" />
										{selected.airportCode}
									</button>
								</div>
							)}
						</div>

						<div className="flex items-center gap-2">
							{hasCandidates && (
								<button
									type="button"
									onClick={handleReset}
									className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-600 transition-colors hover:border-slate-300 hover:text-slate-950"
								>
									<RotateCcw className="h-3 w-3" />
									<span className="hidden sm:inline">{t.reset}</span>
								</button>
							)}
							<div
								role="tablist"
								aria-label={t.ranking}
								className="inline-flex rounded-lg bg-slate-100 p-0.5 text-[11.5px] font-medium"
							>
								<button
									type="button"
									role="tab"
									aria-selected={viewMode === "detail"}
									onClick={() => setViewMode("detail")}
									className={cn(
										"inline-flex items-center gap-1 rounded-md px-2.5 py-1 transition-all",
										viewMode === "detail"
											? "bg-white text-slate-950 shadow-2xs"
											: "text-slate-600 hover:text-slate-900",
									)}
								>
									<LayoutGrid className="h-3 w-3" />
									<span>{t.viewDetail}</span>
								</button>
								<button
									type="button"
									role="tab"
									aria-selected={viewMode === "list"}
									onClick={() => setViewMode("list")}
									className={cn(
										"inline-flex items-center gap-1 rounded-md px-2.5 py-1 transition-all",
										viewMode === "list"
											? "bg-white text-slate-950 shadow-2xs"
											: "text-slate-600 hover:text-slate-900",
									)}
								>
									<List className="h-3 w-3" />
									<span>
										{t.viewList} ({catalog.length || 20})
									</span>
								</button>
							</div>

							<span className="hidden items-center gap-1.5 text-[11px] font-medium text-slate-500 sm:inline-flex">
								<span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
								{t.liveStatus}
							</span>
						</div>
					</div>

					{/* Inline quick trip-parameter editor */}
					{editorOpen && (
						<div className="mt-2.5 flex flex-wrap items-center gap-4 rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-[12px]">
							<div className="flex items-center gap-2">
								<span className="text-slate-500">{t.people}</span>
								<button
									type="button"
									onClick={() => setDraftPeople((p) => Math.max(1, p - 1))}
									className="flex h-6 w-6 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-900"
								>
									<Minus className="h-3 w-3" />
								</button>
								<span className="w-4 text-center font-semibold tabular-nums">
									{draftPeople}
								</span>
								<button
									type="button"
									onClick={() => setDraftPeople((p) => Math.min(12, p + 1))}
									className="flex h-6 w-6 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-900"
								>
									<Plus className="h-3 w-3" />
								</button>
							</div>

							<div className="flex items-center gap-2">
								<span className="text-slate-500">{t.tripContextDays}</span>
								<button
									type="button"
									onClick={() => setDraftDays((d) => Math.max(2, d - 1))}
									className="flex h-6 w-6 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-900"
								>
									<Minus className="h-3 w-3" />
								</button>
								<span className="w-4 text-center font-semibold tabular-nums">
									{draftDays}
								</span>
								<button
									type="button"
									onClick={() => setDraftDays((d) => Math.min(10, d + 1))}
									className="flex h-6 w-6 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-900"
								>
									<Plus className="h-3 w-3" />
								</button>
							</div>

							<div className="flex flex-wrap items-center gap-1">
								{GATEWAY_AIRPORTS.map((code) => (
									<button
										key={code}
										type="button"
										onClick={() => setDraftAirport(code)}
										className={cn(
											"rounded-md px-2 py-0.5 text-[11px] font-medium transition-colors",
											draftAirport === code
												? "bg-slate-900 text-white"
												: "bg-white text-slate-600 border border-slate-200 hover:bg-slate-100",
										)}
									>
										{code}
									</button>
								))}
							</div>

							<button
								type="button"
								disabled={loading}
								onClick={applyQuickTripEdit}
								className="ml-auto rounded-full bg-[#3185FA] px-3.5 py-1 text-[11.5px] font-semibold text-white transition-colors hover:bg-[#2563EB] disabled:opacity-40"
							>
								{t.applyTripChange}
							</button>
						</div>
					)}

					{/* Full-width AI command input + quick chips */}
					<form onSubmit={handleSubmit} className="mt-2.5 space-y-2">
						<div className="flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50/70 py-1 pl-4 pr-1.5 transition-all focus-within:border-[#3185FA] focus-within:bg-white focus-within:ring-2 focus-within:ring-[#3185FA]/15">
							<input
								value={input}
								onChange={(e) => setInput(e.target.value)}
								placeholder={t.placeholder}
								className="min-w-0 flex-1 bg-transparent text-[13px] text-slate-900 outline-none placeholder:text-slate-400"
							/>
							<button
								type="submit"
								disabled={loading || !input.trim()}
								aria-label={t.send}
								className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#3185FA] text-white transition-colors hover:bg-[#2563EB] disabled:opacity-35"
							>
								{loading ? (
									<Loader2 className="h-4 w-4 animate-spin" />
								) : (
									<ArrowUp className="h-4 w-4" />
								)}
							</button>
						</div>

						<div className="flex flex-wrap items-center justify-between gap-2">
							<div className="flex flex-wrap items-center gap-1.5">
								{activeSuggestions.map((example) => (
									<button
										key={example}
										type="button"
										onClick={() => void sendQuery(example)}
										className="rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-[11px] text-slate-600 transition-colors hover:border-[#3185FA] hover:text-slate-900"
									>
										{example}
									</button>
								))}
								{messages.length === 0 && (
									<button
										type="button"
										onClick={() =>
											void sendQuery(
												locale === "en" ? "Help me choose" : "Ayúdame a elegir",
											)
										}
										className="rounded-full bg-slate-900 px-2.5 py-0.5 text-[11px] font-medium text-white transition-colors hover:bg-slate-800"
									>
										{t.help}
									</button>
								)}
							</div>

							{messages.length > 2 && (
								<button
									type="button"
									onClick={() => setHistoryOpen((v) => !v)}
									className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 hover:text-slate-900"
								>
									<MessageSquare className="h-3 w-3" />
									<span>
										{historyOpen
											? t.hideHistory
											: `${t.historyLabel} (${Math.ceil(messages.length / 2)})`}
									</span>
								</button>
							)}
						</div>
					</form>

					{/* Single-line live AI insight / status banner */}
					{bannerText && (
						<div className="mt-2 flex items-start gap-2 rounded-xl border border-blue-100 bg-blue-50/55 px-3 py-2 text-[12.5px] leading-snug text-slate-700">
							{latestAssistant?.loading ? (
								<Loader2 className="mt-0.5 h-3.5 w-3.5 shrink-0 animate-spin text-[#3185FA]" />
							) : (
								<Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#3185FA]" />
							)}
							<p className="min-w-0 flex-1">{renderBold(bannerText)}</p>
						</div>
					)}

					{/* Expandable conversation history when user has multiple turns */}
					{historyOpen && messages.length > 0 && (
						<div className="alps-scroll mt-2 max-h-44 space-y-2 overflow-y-auto rounded-xl border border-slate-100 bg-slate-50 p-2.5">
							{messages.map((msg) => (
								<div
									key={msg.id}
									className={msg.role === "user" ? "flex justify-end" : ""}
								>
									<div
										className={
											msg.role === "user"
												? "max-w-[80%] rounded-xl bg-slate-900 px-3 py-1.5 text-[12px] text-white"
												: "rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-[12px] text-slate-700"
										}
									>
										{msg.loading ? "..." : renderBold(msg.content)}
									</div>
								</div>
							))}
						</div>
					)}
				</div>

				{/* 2. LIST MODE OR COMPACT DETAIL MODE */}
				{viewMode === "list" ? (
					<ResortListView
						resorts={catalog}
						loading={catalogLoading}
						lang={locale}
						selectedResortId={selected?.resortId}
						onSelectResort={handleSelectCatalogResort}
						labels={{
							sortBy: t.sortBy,
							sortRecommended: t.sortRecommended,
							sortTransfer: t.sortTransfer,
							sortBeginners: t.sortBeginners,
							sortApres: t.sortApres,
							sortPistes: t.sortPistes,
							sortHintRecommended: t.sortHintRecommended,
							sortHintTransfer: t.sortHintTransfer,
							sortHintBeginners: t.sortHintBeginners,
							sortHintApres: t.sortHintApres,
							sortHintPistes: t.sortHintPistes,
							colResort: t.colResort,
							colTransfer: t.colTransfer,
							colSkill: t.colSkill,
							colApres: t.colApres,
							showAllResorts: t.showAllResorts,
							showTopTen: t.showTopTen,
							allCountries: t.allCountries,
							km: t.km,
							loading: t.loadingCatalog,
							inspect: t.inspect,
						}}
					/>
				) : loading && !selected ? (
					/* Immediate Bento skeleton — avoids blank white box during initial fetch */
					<div className="space-y-3 animate-pulse">
						<div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
							{[0, 1, 2].map((i) => (
								<div
									key={i}
									className="h-[72px] rounded-xl border border-slate-200 bg-white"
								/>
							))}
						</div>
						<div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
							<div className="h-[340px] rounded-2xl border border-slate-200 bg-white" />
							<div className="h-[340px] rounded-2xl border border-slate-200 bg-white" />
							<div className="h-[340px] rounded-2xl border border-slate-200 bg-white" />
						</div>
					</div>
				) : (
					selected && (
						<>
							{/* Compact Top-3 Ranking Strip */}
							<div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
								{trips.slice(0, 3).map((trip, idx) => {
									const active = selected.resortId === trip.resortId;
									const pp =
										trip.perPersonTotalEur ??
										computeLiveCost(trip, DEFAULT_COST_TOGGLES).perPersonEur;
									const snowCm = trip.snow.snow7dCm ?? 0;
									return (
										<button
											key={trip.resortId}
											type="button"
											onClick={() => selectResort(trip.resortId)}
											className={cn(
												"rounded-xl border px-3 py-2 text-left transition-all",
												active
													? "border-[#3185FA] bg-blue-50/40 shadow-2xs ring-2 ring-[#3185FA]/15"
													: "border-slate-200 bg-white hover:border-slate-300",
											)}
										>
											<div className="flex items-center justify-between gap-2">
												<div className="flex min-w-0 items-center gap-1.5">
													<span
														className={cn(
															"shrink-0 rounded-full px-2 py-0.5 text-[10.5px] font-semibold",
															idx === 0
																? "bg-[#3185FA] text-white"
																: "bg-slate-100 text-slate-600",
														)}
													>
														{idx === 0 ? t.bestFit : `#${idx + 1}`}
													</span>
													<span className="truncate text-[13.5px] font-semibold text-slate-900">
														{countryFlag(trip.country)} {trip.resortName}
													</span>
												</div>
												<span className="shrink-0 text-[13px] font-bold text-slate-900 tabular-nums">
													{pp !== null ? `${formatEur(pp, locale)}/p` : "—"}
												</span>
											</div>
											<div className="mt-1 flex items-center gap-3 text-[11px] text-slate-500 tabular-nums">
												<span className="inline-flex items-center gap-1">
													<Clock className="h-3 w-3 text-slate-400" />
													{formatTravelDuration(trip.transfer.durationMinutes)}
												</span>
												{snowCm > 0 && (
													<span className="inline-flex items-center gap-1 text-slate-700">
														<Snowflake className="h-3 w-3 text-[#3185FA]" />
														{snowCm} cm
													</span>
												)}
												<span className="ml-auto text-slate-400">
													{formatCountryBadge(trip.country)}
												</span>
											</div>
										</button>
									);
								})}
							</div>

							{/* Compact Scorecard Strip */}
							<ResortScorecard
								trip={selected}
								lang={locale}
								labels={{
									skillTitle: t.skillTitle,
									apresTitle: t.apresTitle,
									transferTitle: t.transferTitle,
								}}
							/>

							{/* Main 3-Column Bento Row: Gallery | Unified 3D Map | Cost & Book */}
							<div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
								<ResortGalleryCard
									trip={selected}
									apiBaseUrl={base}
									snowStat={snowStat}
									labels={{
										prev: t.galleryPrev,
										next: t.galleryNext,
										resort: t.slideResort,
										pistes: t.slidePistes,
										apres: t.slideApres,
										playVideo: t.playVideo,
										km: t.km,
										pistesLabel: t.pistesLabel,
										fromAirport: t.fromAirport,
									}}
								/>

								<UnifiedMapCard
									trip={selected}
									apiBaseUrl={base}
									labels={{
										transferTab: t.transferMap,
										pistesTab: t.pistesMap,
										minutes: t.minutes,
										km: t.km,
										loadingRoute: t.routeLoading,
										fromAirport: t.fromAirport,
										green: t.green,
										blue: t.blue,
										red: t.red,
										black: t.black,
										zoomIn: t.zoomIn,
										zoomOut: t.zoomOut,
										recenter: t.recenter,
									}}
								/>

								<section
									data-mf="live-cost"
									className="flex h-full min-h-[340px] flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs"
								>
									<div>
										<p className="text-[11.5px] font-semibold tracking-tight text-slate-500">
											{t.cost}
										</p>
										<div className="mt-1 flex items-baseline gap-1.5">
											<p className="text-[28px] font-bold leading-none tracking-tight text-slate-900 tabular-nums">
												{cost?.perPersonEur !== null &&
												cost?.perPersonEur !== undefined
													? formatEur(cost.perPersonEur, locale)
													: "—"}
											</p>
											<span className="text-[12.5px] font-medium text-slate-500">
												{t.perPerson}
											</span>
										</div>
										<p className="mt-1 text-[12px] text-slate-500 tabular-nums">
											{cost?.groupTotalEur !== null &&
											cost?.groupTotalEur !== undefined
												? locale === "en"
													? `${t.groupTotal} ${selected.groupSize} ${t.people}: ${formatEur(cost.groupTotalEur, locale)}`
													: `${t.groupTotal} (${selected.groupSize} ${t.people}): ${formatEur(cost.groupTotalEur, locale)}`
												: ""}
										</p>

										<div className="mt-3 space-y-1.5">
											<CostServiceRow
												checked={toggles.transfer}
												onToggle={() =>
													setToggles((prev) => ({
														...prev,
														transfer: !prev.transfer,
													}))
												}
												icon={<BusFront className="h-3.5 w-3.5" />}
												label={t.transfer}
												sublabel={`Alps2Alps · ${selected.airportCode} ↔ ${selected.resortName}`}
												price={
													cost?.transferPerPersonEur !== null &&
													cost?.transferPerPersonEur !== undefined
														? `${formatEur(cost.transferPerPersonEur, locale)}/p`
														: "—"
												}
											/>
											<CostServiceRow
												checked={toggles.rental}
												onToggle={() =>
													setToggles((prev) => ({
														...prev,
														rental: !prev.rental,
													}))
												}
												icon={<SkiGearIcon className="h-3.5 w-3.5" />}
												label={t.rental}
												sublabel={
													selected.rental.packName ||
													((selected.rental.shopCount ??
														selected.shops?.length ??
														0) > 0
														? `${selected.rental.shopCount ?? selected.shops?.length} ${t.shops}`
														: null)
												}
												price={
													cost?.rentalPerPersonEur !== null &&
													cost?.rentalPerPersonEur !== undefined
														? `${formatEur(cost.rentalPerPersonEur, locale)}/p`
														: "—"
												}
											/>
											{selected.skiPass?.available &&
												cost?.skiPassPerPersonEur != null && (
													<CostServiceRow
														checked={toggles.skiPass}
														onToggle={() =>
															setToggles((prev) => ({
																...prev,
																skiPass: !prev.skiPass,
															}))
														}
														icon={<Ticket className="h-3.5 w-3.5" />}
														label={`${t.skiPass} (${selected.skiDays} ${t.skiPassDays})`}
														price={`${formatEur(cost.skiPassPerPersonEur, locale)}/p`}
													/>
												)}
										</div>
									</div>

									{/* Direct zero-scroll booking & WhatsApp actions */}
									<div
										data-mf="booking-bar"
										className="mt-3 flex items-center gap-2 border-t border-slate-100 pt-3"
									>
										{selected.transfer.bookingUrl && (
											<a
												href={selected.transfer.bookingUrl}
												target="_blank"
												rel="noreferrer"
												className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#3185FA] px-3 text-[12.5px] font-semibold text-white shadow-xs transition-colors hover:bg-[#2563EB]"
											>
												<span className="truncate">{t.bookTransfer}</span>
												<ArrowUpRight className="h-3.5 w-3.5 shrink-0" />
											</a>
										)}
										<button
											type="button"
											onClick={() => void handleCopyWhatsapp()}
											title={t.copyWhatsapp}
											aria-label={t.copyWhatsapp}
											className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 text-[12px] font-medium text-slate-700 transition-colors hover:border-slate-300 hover:bg-white"
										>
											{copied ? (
												<Check className="h-3.5 w-3.5 text-emerald-600" />
											) : (
												<Copy className="h-3.5 w-3.5 text-slate-500" />
											)}
											<span className="hidden xl:inline">
												{copied ? t.copied : "WhatsApp"}
											</span>
										</button>
									</div>
								</section>
							</div>
						</>
					)
				)}
					</>
				)}
			</div>
		</section>
	);
}
