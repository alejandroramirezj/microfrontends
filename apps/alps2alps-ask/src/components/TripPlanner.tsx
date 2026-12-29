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
	Minus,
	Plane,
	Plus,
	Snowflake,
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
import type {
	CatalogResortSummary,
	ChatApiResponse,
	ChatMessage,
	CostToggles,
	TripOptionCard,
	TripState,
} from "../types";
import { PistesMapCard } from "./PistesMapCard";
import { ResortGalleryCard } from "./ResortGalleryCard";
import { ResortListView } from "./ResortListView";
import { ResortScorecard } from "./ResortScorecard";
import { TransferMapCard } from "./TransferMapCard";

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
				<strong key={idx} className="font-semibold text-[#0F172A]">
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
				? `, while **${second.resortName}** leads on forecast snow (${snowSecond} cm).`
				: ".";
		return `Live comparison for **${first.groupSize} people** (${first.skiDays} days from ${first.airportCode}): **${first.resortName}** ranks #1 with a ${transferFirst} transfer${contrast}`;
	}
	const contrast =
		second && snowSecond > snowFirst
			? `, aunque **${second.resortName}** destaca en nieve prevista (${snowSecond} cm).`
			: ".";
	return `Comparativa en vivo para **${first.groupSize} personas** (${first.skiDays} días desde ${first.airportCode}): **${first.resortName}** lidera con ${transferFirst} de transfer${contrast}`;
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

function useWideLayout() {
	const [wide, setWide] = useState(() =>
		typeof window !== "undefined"
			? window.matchMedia("(min-width: 960px)").matches
			: true,
	);
	useEffect(() => {
		const media = window.matchMedia("(min-width: 960px)");
		const sync = () => setWide(media.matches);
		sync();
		media.addEventListener("change", sync);
		return () => media.removeEventListener("change", sync);
	}, []);
	return wide;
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
			className={`flex w-full items-center justify-between gap-3 rounded-xl border px-3 py-2.5 text-left transition-all ${
				checked
					? "border-[#DBEAFE] bg-[#F8FBFF] text-[#0F172A]"
					: "border-[#F1F5F9] bg-white text-[#94A3B8] hover:border-[#E2E8F0] hover:bg-[#F8FAFC]"
			}`}
		>
			<span className="flex min-w-0 items-center gap-2.5">
				<span
					className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl transition-colors ${
						checked
							? "bg-[#3185FA] text-white shadow-xs"
							: "bg-[#F1F5F9] text-[#94A3B8]"
					}`}
				>
					{icon}
				</span>
				<span className="min-w-0">
					<span className="block truncate text-[13px] font-semibold leading-tight">
						{label}
					</span>
					{sublabel && (
						<span className="mt-0.5 block truncate text-[11px] text-[#64748B]">
							{sublabel}
						</span>
					)}
				</span>
			</span>
			<span
				className={`shrink-0 text-[13px] font-semibold tabular-nums ${
					checked ? "text-[#0F172A]" : "text-[#94A3B8] line-through"
				}`}
			>
				{price}
			</span>
		</button>
	);
}

export function TripPlanner({
	apiBaseUrl = "",
	embedded = false,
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
	const [defaultLoading, setDefaultLoading] = useState(true);
	const [statusOpen, setStatusOpen] = useState(false);
	const [editorOpen, setEditorOpen] = useState(false);
	const [draftPeople, setDraftPeople] = useState(4);
	const [draftDays, setDraftDays] = useState(4);
	const [draftAirport, setDraftAirport] = useState("INN");
	const [copied, setCopied] = useState(false);
	const [sheetOpen, setSheetOpen] = useState(false);
	const [toggles, setToggles] = useState<CostToggles>(DEFAULT_COST_TOGGLES);
	const sheetRef = useRef<HTMLDialogElement | null>(null);
	const tripStateRef = useRef(tripState);
	tripStateRef.current = tripState;
	const initialPromptSentRef = useRef<string | null>(null);
	const catalogFetchedRef = useRef(false);
	const wideLayout = useWideLayout();

	const selected = useMemo(
		() => trips.find((trip) => trip.resortId === selectedId) || trips[0] || null,
		[trips, selectedId],
	);
	const winner = trips[0] || null;
	const cost = selected ? computeLiveCost(selected, toggles) : null;
	const initialSummary = useMemo(
		() => buildInitialSummary(trips, locale),
		[locale, trips],
	);

	useEffect(() => {
		if (!selected) return;
		setDraftPeople(selected.groupSize || 4);
		setDraftDays(selected.skiDays || 4);
		setDraftAirport(selected.airportCode || "INN");
	}, [selected]);

	useEffect(() => {
		// Warm MapLibre worker Blob URL in parallel with default plan fetch
		void ensureMaplibreWorker().catch(() => undefined);
	}, []);

	useEffect(() => {
		let cancelled = false;
		(async () => {
			try {
				const res = await fetch(`${base}/api/plan/default?lang=${locale}`);
				const data = (await res.json()) as ChatApiResponse;
				if (cancelled) return;
				if (data.trips?.length) {
					setTrips(data.trips);
					setSelectedId(data.recommendedId || data.trips[0]?.resortId || null);
					setTripState(data.tripState || {});
					// Prefetch winter photos for top 3 resorts so switching is instant
					for (const trip of data.trips.slice(0, 3)) {
						void fetchResortPhotos({
							apiBaseUrl: base,
							resort: trip.resortName,
							country: trip.country,
							slug: trip.resortId,
						});
					}
				}
			} catch {
				// keep empty until the first user message
			} finally {
				if (!cancelled) setDefaultLoading(false);
			}
		})();
		return () => {
			cancelled = true;
		};
	}, [base, locale]);

	useEffect(() => {
		// Pre-warm the 20-resort catalog in the background once idle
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
				if (data.trips?.length) {
					setTrips(data.trips);
					setSelectedId(data.recommendedId || data.trips[0]?.resortId || null);
					setViewMode("detail");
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

	function openSheet() {
		setSheetOpen(true);
		sheetRef.current?.showModal();
	}

	const snowStat = selected
		? freshSnowForecastStat(selected.snow.snow7dCm, locale)
		: null;
	const activeSuggestions = messages.length > 0 ? t.followUps : t.examples;

	const rankingAndGrid = (showRankingHeading: boolean, mountMaps: boolean) => (
		<div className="flex min-h-0 flex-1 flex-col gap-3">
			<div className="shrink-0">
				{showRankingHeading && (
					<div className="mb-2 flex items-center justify-between gap-2">
						<p className="text-[12px] font-semibold tracking-tight text-[#475569]">
							{t.ranking}
						</p>
						<div
							role="tablist"
							aria-label={t.ranking}
							className="inline-flex rounded-full border border-[#E2E8F0] bg-white p-0.5 text-[11.5px] font-medium"
						>
							<button
								type="button"
								role="tab"
								aria-selected={viewMode === "detail"}
								onClick={() => setViewMode("detail")}
								className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 transition-colors ${
									viewMode === "detail"
										? "bg-[#0F172A] text-white"
										: "text-[#475569] hover:text-[#0F172A]"
								}`}
							>
								<LayoutGrid className="h-3 w-3" />
								<span>{t.viewDetail}</span>
							</button>
							<button
								type="button"
								role="tab"
								aria-selected={viewMode === "list"}
								onClick={() => setViewMode("list")}
								className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 transition-colors ${
									viewMode === "list"
										? "bg-[#0F172A] text-white"
										: "text-[#475569] hover:text-[#0F172A]"
								}`}
							>
								<List className="h-3 w-3" />
								<span>
									{t.viewList} ({catalog.length || 20})
								</span>
							</button>
						</div>
					</div>
				)}

				{viewMode === "detail" && (
					<div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
						{trips.slice(0, 3).map((trip, idx) => {
							const active = selected?.resortId === trip.resortId;
							const pp =
								trip.perPersonTotalEur ??
								computeLiveCost(trip, DEFAULT_COST_TOGGLES).perPersonEur;
							const countryBadge = formatCountryBadge(trip.country);
							const snowCm = trip.snow.snow7dCm ?? 0;
							return (
								<button
									key={trip.resortId}
									type="button"
									onClick={() => selectResort(trip.resortId)}
									className={`group rounded-2xl border p-3 text-left transition-all duration-150 ${
										active
											? "border-[#3185FA] bg-[#F8FBFF] shadow-sm ring-2 ring-[#3185FA]/15"
											: "border-[#E2E8F0] bg-white hover:border-[#CBD5E1] hover:bg-[#FCFDFE]"
									}`}
								>
									<div className="flex items-center justify-between gap-1.5">
										<span
											className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10.5px] font-semibold ${
												idx === 0
													? "bg-[#3185FA]/12 text-[#1D4ED8]"
													: "bg-[#F1F5F9] text-[#475569]"
											}`}
										>
											{idx === 0 ? t.bestFit : `#${idx + 1}`}
										</span>
										{countryBadge && (
											<span className="truncate text-[11px] font-medium text-[#475569]">
												{countryBadge}
											</span>
										)}
									</div>
									<div className="mt-1.5 flex items-baseline justify-between gap-2">
										<p className="truncate text-[14.5px] font-semibold tracking-tight text-[#0F172A]">
											{trip.resortName}
										</p>
										<p className="shrink-0 text-[13px] font-semibold text-[#0F172A] tabular-nums">
											{pp !== null ? `${formatEur(pp, locale)}/p` : "—"}
										</p>
									</div>
									<div className="mt-1.5 flex items-center gap-2.5 text-[11px] text-[#64748B] tabular-nums">
										<span className="inline-flex items-center gap-1">
											<Clock className="h-3 w-3 text-[#94A3B8]" />
											{formatTravelDuration(trip.transfer.durationMinutes)}
										</span>
										{snowCm > 0 && (
											<span className="inline-flex items-center gap-1 text-[#0F172A]">
												<Snowflake className="h-3 w-3 text-[#3185FA]" />
												{snowCm} cm
											</span>
										)}
									</div>
								</button>
							);
						})}
					</div>
				)}
			</div>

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
			) : (
				selected && (
					<>
						<ResortScorecard
							trip={selected}
							lang={locale}
							labels={{
								skillTitle: t.skillTitle,
								apresTitle: t.apresTitle,
								transferTitle: t.transferTitle,
							}}
						/>

						<div className="grid min-h-0 flex-1 grid-cols-1 gap-3 md:grid-cols-2 md:auto-rows-[minmax(285px,1fr)]">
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

							<section
								data-mf="live-cost"
								className="flex h-full min-h-[285px] flex-col justify-between rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)]"
							>
								<div>
									<p className="text-[12px] font-semibold tracking-tight text-[#475569]">
										{t.cost}
									</p>
									<div className="mt-1.5 flex items-baseline gap-1.5">
										<p className="text-[32px] font-bold leading-none tracking-tight text-[#0F172A] tabular-nums">
											{cost?.perPersonEur !== null &&
											cost?.perPersonEur !== undefined
												? formatEur(cost.perPersonEur, locale)
												: "—"}
										</p>
										<span className="text-[13px] font-medium text-[#64748B]">
											{t.perPerson}
										</span>
									</div>
									<p className="mt-1 text-[12.5px] text-[#64748B] tabular-nums">
										{cost?.groupTotalEur !== null &&
										cost?.groupTotalEur !== undefined
											? locale === "en"
												? `${t.groupTotal} ${selected.groupSize} ${t.people}: ${formatEur(cost.groupTotalEur, locale)}`
												: `${t.groupTotal} (${selected.groupSize} ${t.people}): ${formatEur(cost.groupTotalEur, locale)}`
											: ""}
									</p>

									<div className="mt-3.5 space-y-2">
										<CostServiceRow
											checked={toggles.transfer}
											onToggle={() =>
												setToggles((prev) => ({
													...prev,
													transfer: !prev.transfer,
												}))
											}
											icon={<BusFront className="h-4 w-4" />}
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
											icon={<SkiGearIcon className="h-4 w-4" />}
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
													icon={<Ticket className="h-4 w-4" />}
													label={`${t.skiPass} (${selected.skiDays} ${t.skiPassDays})`}
													price={`${formatEur(cost.skiPassPerPersonEur, locale)}/p`}
												/>
											)}
									</div>
								</div>

								<p className="mt-3 text-[11px] text-[#64748B]">{t.costHint}</p>
							</section>

							{mountMaps && (
								<TransferMapCard
									trip={selected}
									apiBaseUrl={base}
									title={t.transferMap}
									minutesLabel={t.minutes}
									kmLabel={t.km}
									loadingLabel={t.routeLoading}
									fromAirportLabel={t.fromAirport}
									zoomInLabel={t.zoomIn}
									zoomOutLabel={t.zoomOut}
									recenterLabel={t.recenter}
								/>
							)}
							{mountMaps && (
								<PistesMapCard
									trip={selected}
									title={t.pistesMap}
									kmLabel={t.km}
									liftsLabel={t.lifts}
									green={t.green}
									blue={t.blue}
									red={t.red}
									black={t.black}
									zoomInLabel={t.zoomIn}
									zoomOutLabel={t.zoomOut}
									recenterLabel={t.recenter}
								/>
							)}
						</div>

						{/* Bottom summary & booking bar — placed at the natural decision point */}
						<div
							data-mf="booking-bar"
							className="flex flex-col gap-2.5 rounded-2xl border border-[#E2E8F0] bg-white px-4 py-3 shadow-[0_1px_3px_rgba(15,23,42,0.05)] sm:flex-row sm:items-center sm:justify-between"
						>
							<div className="min-w-0">
								<p className="truncate text-[13.5px] font-semibold text-[#0F172A]">
									{countryFlag(selected.country)} {selected.resortName}
									{cost?.perPersonEur != null && (
										<span className="ml-2 text-[#3185FA] tabular-nums">
											{formatEur(cost.perPersonEur, locale)}/p
										</span>
									)}
								</p>
								<p className="text-[11.5px] text-[#64748B] tabular-nums">
									{selected.groupSize} {t.people} · {selected.skiDays}{" "}
									{t.tripContextDays} · {selected.airportCode}
								</p>
							</div>

							<div className="flex flex-wrap items-center gap-2">
								<button
									type="button"
									onClick={() => void handleCopyWhatsapp()}
									className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-3 text-[12px] font-medium text-[#334155] transition-colors hover:border-[#CBD5E1] hover:bg-white"
								>
									{copied ? (
										<Check className="h-3.5 w-3.5 text-[#16A34A]" />
									) : (
										<Copy className="h-3.5 w-3.5 text-[#64748B]" />
									)}
									<span>{copied ? t.copied : t.copyWhatsapp}</span>
								</button>

								{toggles.rental && selected.rental.bookingUrl && (
									<a
										href={selected.rental.bookingUrl}
										target="_blank"
										rel="noreferrer"
										className="inline-flex h-9 items-center gap-1 rounded-full border border-[#CBD5E1] bg-white px-3 text-[12px] font-semibold text-[#0F172A] transition-colors hover:border-[#94A3B8] hover:bg-[#F8FAFC]"
									>
										<span>{t.bookRental}</span>
										<ArrowUpRight className="h-3.5 w-3.5 text-[#64748B]" />
									</a>
								)}

								{selected.transfer.bookingUrl && (
									<a
										href={selected.transfer.bookingUrl}
										target="_blank"
										rel="noreferrer"
										className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#3185FA] px-4 text-[12.5px] font-semibold text-white shadow-sm transition-colors hover:bg-[#2563EB]"
									>
										<span>{t.bookTransfer}</span>
										<ArrowUpRight className="h-4 w-4" />
									</a>
								)}
							</div>
						</div>
					</>
				)
			)}
		</div>
	);

	return (
		<section
			className={`flex w-full flex-col bg-[#F8FAFC] text-[#0F172A] ${
				embedded ? "h-auto min-h-0" : "min-h-[720px] h-[100dvh] overflow-hidden"
			} ${className ?? ""}`}
		>
			<div
				className={`mx-auto flex w-full max-w-[1440px] flex-col min-[960px]:flex-row ${
					embedded ? "h-auto" : "h-full"
				}`}
			>
				<div
					className={`flex w-full flex-col border-[#E2E8F0] bg-white min-[960px]:w-[33%] min-[960px]:border-r ${
						embedded ? "min-h-[540px] min-[960px]:min-h-[760px]" : "h-full"
					}`}
				>
					<div className="flex items-center justify-between border-b border-[#F1F5F9] px-4 py-3">
						<p className="text-[15px] font-semibold tracking-tight text-[#0F172A]">
							{t.title}
						</p>
						<button
							type="button"
							onClick={() => setStatusOpen((v) => !v)}
							title={t.liveApis}
							className="inline-flex max-w-[60%] items-center gap-1.5 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 text-[11px] font-medium text-[#475569] transition-colors hover:border-[#CBD5E1]"
						>
							<span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#22C55E]" />
							<span className="truncate">
								{statusOpen ? t.liveApis : t.liveStatus}
							</span>
						</button>
					</div>

					{/* Interactive editable trip-context pills */}
					{selected && (
						<div className="border-b border-[#F1F5F9] bg-[#F8FAFC]/70 px-4 py-2">
							<div className="flex flex-wrap items-center gap-1.5 text-[11px] font-medium text-[#475569]">
								<button
									type="button"
									onClick={() => setEditorOpen((v) => !v)}
									className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 transition-colors ${
										editorOpen
											? "border-[#3185FA] bg-[#EFF6FF] text-[#1D4ED8]"
											: "border-[#E2E8F0] bg-white hover:border-[#3185FA]"
									}`}
								>
									<Users className="h-3 w-3 text-[#3185FA]" />
									{selected.groupSize} {t.people}
								</button>
								<button
									type="button"
									onClick={() => setEditorOpen((v) => !v)}
									className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 transition-colors ${
										editorOpen
											? "border-[#3185FA] bg-[#EFF6FF] text-[#1D4ED8]"
											: "border-[#E2E8F0] bg-white hover:border-[#3185FA]"
									}`}
								>
									<Calendar className="h-3 w-3 text-[#3185FA]" />
									{selected.skiDays} {t.tripContextDays}
								</button>
								<button
									type="button"
									onClick={() => setEditorOpen((v) => !v)}
									className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 transition-colors ${
										editorOpen
											? "border-[#3185FA] bg-[#EFF6FF] text-[#1D4ED8]"
											: "border-[#E2E8F0] bg-white hover:border-[#3185FA]"
									}`}
								>
									<Plane className="h-3 w-3 text-[#3185FA]" />
									{selected.airportCode}
								</button>
							</div>

							{editorOpen && (
								<div className="mt-2.5 space-y-2.5 rounded-xl border border-[#E2E8F0] bg-white p-3 text-[12px] shadow-xs">
									<div className="flex items-center justify-between">
										<span className="text-[#475569]">{t.people}</span>
										<div className="inline-flex items-center gap-2">
											<button
												type="button"
												onClick={() =>
													setDraftPeople((p) => Math.max(1, p - 1))
												}
												className="flex h-6 w-6 items-center justify-center rounded-full border border-[#E2E8F0] text-[#0F172A] hover:bg-[#F8FAFC]"
											>
												<Minus className="h-3 w-3" />
											</button>
											<span className="w-5 text-center font-semibold tabular-nums">
												{draftPeople}
											</span>
											<button
												type="button"
												onClick={() =>
													setDraftPeople((p) => Math.min(12, p + 1))
												}
												className="flex h-6 w-6 items-center justify-center rounded-full border border-[#E2E8F0] text-[#0F172A] hover:bg-[#F8FAFC]"
											>
												<Plus className="h-3 w-3" />
											</button>
										</div>
									</div>

									<div className="flex items-center justify-between">
										<span className="text-[#475569]">{t.tripContextDays}</span>
										<div className="inline-flex items-center gap-2">
											<button
												type="button"
												onClick={() => setDraftDays((d) => Math.max(2, d - 1))}
												className="flex h-6 w-6 items-center justify-center rounded-full border border-[#E2E8F0] text-[#0F172A] hover:bg-[#F8FAFC]"
											>
												<Minus className="h-3 w-3" />
											</button>
											<span className="w-5 text-center font-semibold tabular-nums">
												{draftDays}
											</span>
											<button
												type="button"
												onClick={() => setDraftDays((d) => Math.min(10, d + 1))}
												className="flex h-6 w-6 items-center justify-center rounded-full border border-[#E2E8F0] text-[#0F172A] hover:bg-[#F8FAFC]"
											>
												<Plus className="h-3 w-3" />
											</button>
										</div>
									</div>

									<div className="flex flex-wrap gap-1">
										{GATEWAY_AIRPORTS.map((code) => (
											<button
												key={code}
												type="button"
												onClick={() => setDraftAirport(code)}
												className={`rounded-full px-2 py-0.5 text-[11px] font-medium transition-colors ${
													draftAirport === code
														? "bg-[#0F172A] text-white"
														: "bg-[#F1F5F9] text-[#475569] hover:bg-[#E2E8F0]"
												}`}
											>
												{code}
											</button>
										))}
									</div>

									<button
										type="button"
										disabled={loading}
										onClick={applyQuickTripEdit}
										className="w-full rounded-full bg-[#3185FA] py-1.5 text-[12px] font-semibold text-white transition-colors hover:bg-[#2563EB] disabled:opacity-40"
									>
										{t.applyTripChange}
									</button>
								</div>
							)}
						</div>
					)}

					<div className="alps-scroll min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-3.5">
						<div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-3 text-[13px] leading-relaxed text-[#334155]">
							<p>{t.welcome}</p>
							{initialSummary && messages.length === 0 && (
								<p className="mt-2 border-t border-[#E2E8F0] pt-2 text-[12.5px] text-[#475569]">
									{renderBold(initialSummary)}
								</p>
							)}
						</div>
						{defaultLoading && trips.length === 0 && (
							<p className="text-[13px] text-[#64748B]">{t.loadingDefault}</p>
						)}
						{messages.map((msg) => (
							<div
								key={msg.id}
								className={msg.role === "user" ? "flex justify-end" : ""}
							>
								<div
									className={
										msg.role === "user"
											? "max-w-[85%] rounded-2xl bg-[#0F172A] px-3.5 py-2 text-[13px] text-white"
											: "rounded-2xl border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-[13px] leading-relaxed text-[#0F172A]"
									}
								>
									{msg.loading ? (
										<div className="flex items-center gap-2 text-[12px] text-[#475569]">
											<Loader2 className="h-4 w-4 shrink-0 animate-spin text-[#3185FA]" />
											<span>{progressLabel || t.liveStatus}</span>
										</div>
									) : (
										renderBold(msg.content)
									)}
								</div>
							</div>
						))}
					</div>

					{winner && (
						<button
							type="button"
							onClick={openSheet}
							className="mx-4 mb-2 flex items-center justify-between rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2 text-left text-[12px] font-medium min-[960px]:hidden"
						>
							<span className="truncate">
								#1 {formatCountryBadge(winner.country)} {winner.resortName}
								{winner.perPersonTotalEur
									? ` · ${formatEur(winner.perPersonTotalEur, locale)}/p`
									: ""}
							</span>
							<span className="shrink-0 pl-2 font-semibold text-[#3185FA]">
								{t.viewResorts} ▲
							</span>
						</button>
					)}

					<form
						onSubmit={handleSubmit}
						className="border-t border-[#E2E8F0] bg-[#F8FAFC]/60 px-4 py-3"
					>
						<div className="mb-2.5 flex flex-wrap gap-1.5">
							{activeSuggestions.map((example) => (
								<button
									key={example}
									type="button"
									onClick={() => void sendQuery(example)}
									className="rounded-full border border-[#E2E8F0] bg-white px-2.5 py-1 text-[11px] text-[#334155] transition-colors hover:border-[#3185FA] hover:text-[#0F172A]"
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
									className="rounded-full bg-[#0F172A] px-3 py-1 text-[11px] font-medium text-white transition-colors hover:bg-[#1E293B]"
								>
									{t.help}
								</button>
							)}
						</div>
						<div className="flex items-center gap-2 rounded-full border border-[#CBD5E1] bg-white py-1.5 pl-4 pr-1.5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] focus-within:border-[#3185FA] focus-within:ring-2 focus-within:ring-[#3185FA]/15">
							<input
								value={input}
								onChange={(e) => setInput(e.target.value)}
								placeholder={t.placeholder}
								className="min-w-0 flex-1 bg-transparent text-[13px] text-[#0F172A] outline-none placeholder:text-[#94A3B8]"
							/>
							<button
								type="submit"
								disabled={loading || !input.trim()}
								aria-label={t.send}
								className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#3185FA] text-white transition-colors hover:bg-[#2563EB] disabled:opacity-35"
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

				<div
					className={`hidden flex-1 flex-col p-4 min-[960px]:flex ${
						embedded ? "h-auto" : "alps-scroll h-full overflow-y-auto"
					}`}
				>
					{rankingAndGrid(true, wideLayout)}
				</div>
			</div>

			<dialog
				ref={sheetRef}
				aria-labelledby="sheet-title"
				closedby="any"
				className="m-0 mt-auto max-h-[92dvh] w-full max-w-none overflow-y-auto rounded-t-3xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 min-[960px]:hidden"
				onClose={() => setSheetOpen(false)}
			>
				<div className="mb-3 flex items-center justify-between">
					<h1 id="sheet-title" className="text-[15px] font-semibold">
						{t.ranking}
					</h1>
					<form method="dialog">
						<button className="text-[12px] font-medium text-[#64748B]">
							{t.close}
						</button>
					</form>
				</div>
				{sheetOpen && rankingAndGrid(true, !wideLayout)}
			</dialog>
		</section>
	);
}
