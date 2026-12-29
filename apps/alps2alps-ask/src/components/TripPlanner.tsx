import {
	ArrowUp,
	Calendar,
	Check,
	Clock,
	Loader2,
	Plane,
	Snowflake,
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
import { formatCountryBadge } from "../lib/country";
import { formatTravelDuration } from "../lib/duration";
import { formatEur } from "../lib/money";
import { stripRawUrls } from "../lib/sanitize";
import { freshSnowForecastStat } from "../lib/snowStat";
import { readChatSse } from "../lib/sse";
import type {
	ChatApiResponse,
	ChatMessage,
	CostToggles,
	TripOptionCard,
	TripState,
} from "../types";
import { PistesMapCard } from "./PistesMapCard";
import { ResortGalleryCard } from "./ResortGalleryCard";
import { TransferMapCard } from "./TransferMapCard";

export interface TripPlannerProps {
	apiBaseUrl?: string;
	embedded?: boolean;
	lang?: string;
	prompt?: string;
	className?: string;
}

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

function CostToggleRow({
	checked,
	onToggle,
	label,
	price,
}: {
	checked: boolean;
	onToggle: () => void;
	label: string;
	price: string;
}) {
	return (
		<button
			type="button"
			role="switch"
			aria-checked={checked}
			onClick={onToggle}
			className={`flex w-full items-center justify-between gap-2 rounded-xl border px-2.5 py-2 text-left text-[12.5px] transition-colors ${
				checked
					? "border-[#E2E8F0] bg-[#F8FAFC] text-[#0F172A]"
					: "border-transparent bg-transparent text-[#64748B] hover:bg-[#F8FAFC]"
			}`}
		>
			<span className="flex min-w-0 items-center gap-2.5">
				<span
					className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-md border transition-colors ${
						checked
							? "border-[#3185FA] bg-[#3185FA] text-white"
							: "border-[#CBD5E1] bg-white text-transparent"
					}`}
				>
					<Check className="h-3 w-3 stroke-[2.75]" />
				</span>
				<span className="truncate">{label}</span>
			</span>
			<span
				className={`shrink-0 font-medium tabular-nums ${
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
	const [sessionId, setSessionId] = useState(() =>
		typeof crypto !== "undefined" && crypto.randomUUID
			? crypto.randomUUID().slice(0, 12)
			: `a2a-${Date.now().toString(36)}`,
	);
	const [loading, setLoading] = useState(false);
	const [defaultLoading, setDefaultLoading] = useState(true);
	const [statusOpen, setStatusOpen] = useState(false);
	const [sheetOpen, setSheetOpen] = useState(false);
	const [toggles, setToggles] = useState<CostToggles>(DEFAULT_COST_TOGGLES);
	const sheetRef = useRef<HTMLDialogElement | null>(null);
	const tripStateRef = useRef(tripState);
	tripStateRef.current = tripState;
	const initialPromptSentRef = useRef<string | null>(null);
	const wideLayout = useWideLayout();

	const selected = useMemo(
		() => trips.find((trip) => trip.resortId === selectedId) || trips[0] || null,
		[trips, selectedId],
	);
	const winner = trips[0] || null;
	const cost = selected ? computeLiveCost(selected, toggles) : null;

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
			setLoading(true);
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
						? await readChatSse(res, () => undefined, locale)
						: ((await res.json()) as ChatApiResponse);
				if (data.tripState) setTripState(data.tripState);
				if (data.sessionId) setSessionId(data.sessionId);
				if (data.trips?.length) {
					setTrips(data.trips);
					setSelectedId(data.recommendedId || data.trips[0]?.resortId || null);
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

	function selectResort(id: string) {
		setSelectedId(id);
	}

	function openSheet() {
		setSheetOpen(true);
		sheetRef.current?.showModal();
	}

	const snowStat = selected
		? freshSnowForecastStat(selected.snow.snow7dCm, locale)
		: null;

	const rankingAndGrid = (showRankingHeading: boolean, mountMaps: boolean) => (
		<div className="flex min-h-0 flex-1 flex-col gap-3">
			<div className="shrink-0">
				{showRankingHeading && (
					<p className="mb-2 text-[12px] font-semibold tracking-tight text-[#475569]">
						{t.ranking}
					</p>
				)}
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
			</div>

			{selected && (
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

					<section className="flex h-full min-h-[285px] flex-col justify-between rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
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

							<div className="mt-3 space-y-1.5">
								<CostToggleRow
									checked={toggles.transfer}
									onToggle={() =>
										setToggles((prev) => ({
											...prev,
											transfer: !prev.transfer,
										}))
									}
									label={t.transfer}
									price={
										cost?.transferPerPersonEur !== null &&
										cost?.transferPerPersonEur !== undefined
											? `${formatEur(cost.transferPerPersonEur, locale)}/p`
											: "—"
									}
								/>
								<CostToggleRow
									checked={toggles.rental}
									onToggle={() =>
										setToggles((prev) => ({ ...prev, rental: !prev.rental }))
									}
									label={`${t.rental}${selected.rental.packName ? ` (${selected.rental.packName})` : ""}`}
									price={
										cost?.rentalPerPersonEur !== null &&
										cost?.rentalPerPersonEur !== undefined
											? `${formatEur(cost.rentalPerPersonEur, locale)}/p`
											: "—"
									}
								/>
								{selected.skiPass?.available &&
									cost?.skiPassPerPersonEur != null && (
										<CostToggleRow
											checked={toggles.skiPass}
											onToggle={() =>
												setToggles((prev) => ({
													...prev,
													skiPass: !prev.skiPass,
												}))
											}
											label={`${t.skiPass} (${selected.skiDays} ${t.skiPassDays})`}
											price={`${formatEur(cost.skiPassPerPersonEur, locale)}/p`}
										/>
									)}
							</div>
						</div>

						<div className="mt-3 flex flex-wrap items-center gap-2 pt-1">
							<a
								href={selected.transfer.bookingUrl}
								target="_blank"
								rel="noreferrer"
								className="inline-flex h-9 items-center rounded-full bg-[#3185FA] px-4 text-[12.5px] font-semibold text-white shadow-sm transition-colors hover:bg-[#2563EB]"
							>
								{t.book}
							</a>
							<a
								href={selected.rental.bookingUrl}
								target="_blank"
								rel="noreferrer"
								className="inline-flex h-9 items-center rounded-full border border-[#CBD5E1] bg-white px-3.5 text-[12.5px] font-semibold text-[#0F172A] transition-colors hover:border-[#94A3B8] hover:bg-[#F8FAFC]"
							>
								{t.rentCta}
							</a>
							{(selected.rental.shopCount ?? selected.shops?.length ?? 0) > 0 && (
								<span className="inline-flex h-9 items-center text-[11.5px] text-[#64748B]">
									{selected.rental.shopCount ?? selected.shops?.length} {t.shops}
								</span>
							)}
						</div>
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
							lang={locale}
							title={t.pistesMap}
							kmLabel={t.km}
							liftsLabel={t.lifts}
							green={t.green}
							blue={t.blue}
							red={t.red}
							black={t.black}
							beginners={t.beginners}
							apres={t.apres}
							transferFitLabel={t.transferFit}
							zoomInLabel={t.zoomIn}
							zoomOutLabel={t.zoomOut}
							recenterLabel={t.recenter}
						/>
					)}
				</div>
			)}
		</div>
	);

	return (
		<section
			className={`flex min-h-[720px] h-[100dvh] w-full flex-col overflow-hidden bg-[#F8FAFC] text-[#0F172A] ${className ?? ""}`}
		>
			<div className="mx-auto flex h-full w-full max-w-[1440px] flex-col min-[960px]:flex-row">
				<div className="flex h-full w-full flex-col border-[#E2E8F0] bg-white min-[960px]:w-[34%] min-[960px]:border-r">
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

					{selected && (
						<div className="flex flex-wrap items-center gap-1.5 border-b border-[#F1F5F9] bg-[#F8FAFC]/70 px-4 py-2 text-[11px] font-medium text-[#475569]">
							<span className="inline-flex items-center gap-1 rounded-full border border-[#E2E8F0] bg-white px-2 py-0.5">
								<Users className="h-3 w-3 text-[#3185FA]" />
								{selected.groupSize} {t.people}
							</span>
							<span className="inline-flex items-center gap-1 rounded-full border border-[#E2E8F0] bg-white px-2 py-0.5">
								<Calendar className="h-3 w-3 text-[#3185FA]" />
								{selected.skiDays} {t.tripContextDays}
							</span>
							<span className="inline-flex items-center gap-1 rounded-full border border-[#E2E8F0] bg-white px-2 py-0.5">
								<Plane className="h-3 w-3 text-[#3185FA]" />
								{selected.airportCode}
							</span>
						</div>
					)}

					<div className="alps-scroll min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-3.5">
						<div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-3 text-[13px] leading-relaxed text-[#334155]">
							{t.welcome}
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
										<Loader2 className="h-4 w-4 animate-spin text-[#3185FA]" />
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
							{t.examples.map((example) => (
								<button
									key={example}
									type="button"
									onClick={() => void sendQuery(example)}
									className="rounded-full border border-[#E2E8F0] bg-white px-2.5 py-1 text-[11px] text-[#334155] transition-colors hover:border-[#3185FA] hover:text-[#0F172A]"
								>
									{example}
								</button>
							))}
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

				<div className="alps-scroll hidden h-full flex-1 flex-col overflow-y-auto p-4 min-[960px]:flex">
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
				{sheetOpen && rankingAndGrid(false, !wideLayout)}
			</dialog>
		</section>
	);
}
