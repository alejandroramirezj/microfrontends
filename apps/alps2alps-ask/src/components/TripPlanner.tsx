import { ArrowUp, Loader2 } from "lucide-react";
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
import { freshSnowForecastStat } from "../lib/snowStat";
import { readChatSse } from "../lib/sse";
import { formatEur } from "../lib/money";
import { youtubeEmbedUrl } from "../lib/youtube";
import type {
	AccommodationHit,
	ChatApiResponse,
	ChatMessage,
	CostToggles,
	TripOptionCard,
	TripState,
} from "../types";

export interface TripPlannerProps {
	apiBaseUrl?: string;
	embedded?: boolean;
	origin?: string;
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

function fitLabel(score: number, lang: "es" | "en"): string {
	if (score >= 3) return lang === "en" ? "Strong" : "Alto";
	if (score >= 2) return lang === "en" ? "Good" : "Bueno";
	return lang === "en" ? "Limited" : "Limitado";
}

function transferFit(minutes: number): 1 | 2 | 3 {
	if (minutes <= 90) return 3;
	if (minutes <= 150) return 2;
	return 1;
}

export function TripPlanner({
	apiBaseUrl = "",
	origin,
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
	const [tripState, setTripState] = useState<TripState>(() =>
		origin ? { origin } : {},
	);
	const [sessionId, setSessionId] = useState(() =>
		typeof crypto !== "undefined" && crypto.randomUUID
			? crypto.randomUUID().slice(0, 12)
			: `a2a-${Date.now().toString(36)}`,
	);
	const [loading, setLoading] = useState(false);
	const [defaultLoading, setDefaultLoading] = useState(true);
	const [apisOpen, setApisOpen] = useState(false);
	const [sheetOpen, setSheetOpen] = useState(false);
	const [toggles, setToggles] = useState<CostToggles>(DEFAULT_COST_TOGGLES);
	const [stayQuery, setStayQuery] = useState("Hotel");
	const [stays, setStays] = useState<AccommodationHit[]>([]);
	const dialogRef = useRef<HTMLDialogElement | null>(null);
	const sheetRef = useRef<HTMLDialogElement | null>(null);
	const tripStateRef = useRef(tripState);
	tripStateRef.current = tripState;
	const initialPromptSentRef = useRef<string | null>(null);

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
					setStays(data.trips[0]?.accommodations ?? []);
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
		if (selected?.accommodations) setStays(selected.accommodations);
	}, [selected?.resortId, selected?.accommodations]);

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
						origin: tripStateRef.current.origin || origin,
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
							? { ...m, content: data.message, loading: false }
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
		[base, loading, locale, messages, origin, sessionId, t.error],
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

	async function searchStays() {
		if (!selected?.bookingResortId) return;
		const q = stayQuery.trim() || "Hotel";
		const res = await fetch(
			`${base}/api/accommodations?resort_id=${selected.bookingResortId}&q=${encodeURIComponent(q)}`,
		);
		const data = (await res.json()) as { data?: AccommodationHit[] };
		setStays(data.data ?? []);
	}

	function openMedia() {
		dialogRef.current?.showModal();
	}

	function openSheet() {
		setSheetOpen(true);
		sheetRef.current?.showModal();
	}

	const snowStat = selected
		? freshSnowForecastStat(selected.snow.snow7dCm, locale)
		: null;
	const slopeMax = selected?.slopes
		? Math.max(
				selected.slopes.greenKm,
				selected.slopes.blueKm,
				selected.slopes.redKm,
				selected.slopes.blackKm,
				1,
			)
		: 1;

	const rankingAndGrid = (
		<div className="flex min-h-0 flex-1 flex-col gap-3">
			<div>
				<p className="mb-2 text-[11px] font-semibold tracking-[0.08em] text-[#64748B]">
					{t.ranking}
				</p>
				<div className="grid grid-cols-3 gap-2">
					{trips.slice(0, 3).map((trip, idx) => {
						const active = selected?.resortId === trip.resortId;
						const pp =
							trip.perPersonTotalEur ??
							computeLiveCost(trip, DEFAULT_COST_TOGGLES).perPersonEur;
						return (
							<button
								key={trip.resortId}
								type="button"
								onClick={() => selectResort(trip.resortId)}
								className={`rounded-2xl border bg-white p-3 text-left ${
									active
										? "border-[#3185FA]"
										: "border-[#E2E8F0]"
								}`}
							>
								<p className="text-[11px] font-semibold text-[#3185FA]">
									{idx === 0 ? t.bestFit : `#${idx + 1}`}
								</p>
								<p className="mt-1 text-[14px] font-semibold text-[#0F172A]">
									{trip.resortName}
								</p>
								<p className="text-[12px] text-[#0F172A]">
									{pp !== null ? `${formatEur(pp, locale)}/p` : "—"}
								</p>
								<p className="mt-1 line-clamp-2 text-[11px] leading-snug text-[#64748B]">
									{trip.rankReason}
								</p>
							</button>
						);
					})}
				</div>
			</div>

			{selected && (
				<div className="grid min-h-0 flex-1 grid-cols-1 gap-3 md:grid-cols-2">
					<section className="flex h-full flex-col overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white">
						<p className="px-3 pt-3 text-[11px] font-semibold tracking-[0.08em] text-[#64748B]">
							{t.resort}
						</p>
						<img
							src={selected.photoUrl}
							alt=""
							className="mt-2 h-36 w-full object-cover"
						/>
						<div className="space-y-1 p-3">
							<p className="text-[16px] font-semibold text-[#0F172A]">
								{selected.resortName}
							</p>
							<p className="text-[12px] text-[#64748B]">
								{selected.minElevationM}–{selected.maxElevationM} m
							</p>
							<p className="text-[12px] text-[#0F172A]">
								{selected.transfer.distanceKm
									? `${Math.round(selected.transfer.distanceKm)} km · `
									: ""}
								{selected.transfer.durationMinutes} min · {selected.airportCode}
							</p>
							{snowStat && (
								<p className="text-[12px] text-[#0F172A]">{snowStat}</p>
							)}
							<button
								type="button"
								onClick={openMedia}
								className="mt-2 h-9 rounded-full border border-[#E2E8F0] px-3 text-[12px] font-medium text-[#0F172A]"
							>
								{t.viewVideo}
							</button>
						</div>
					</section>

					<section className="rounded-2xl border border-[#E2E8F0] bg-white p-3">
						<p className="text-[11px] font-semibold tracking-[0.08em] text-[#64748B]">
							{t.cost}
						</p>
						<p className="mt-2 text-[28px] font-semibold leading-none text-[#0F172A]">
							{cost?.groupTotalEur !== null && cost?.groupTotalEur !== undefined
								? formatEur(cost.groupTotalEur, locale)
								: "—"}
						</p>
						<p className="mt-1 text-[13px] text-[#64748B]">
							{cost?.perPersonEur !== null && cost?.perPersonEur !== undefined
								? `${formatEur(cost.perPersonEur, locale)} ${t.perPerson}`
								: ""}
						</p>
						<div className="mt-3 space-y-1.5 text-[12px] text-[#0F172A]">
							<label className="flex items-center gap-2">
								<input
									type="checkbox"
									checked={toggles.transfer}
									onChange={() =>
										setToggles((prev) => ({ ...prev, transfer: !prev.transfer }))
									}
								/>
								<span>{t.transfer}</span>
							</label>
							<label className="flex items-center gap-2">
								<input
									type="checkbox"
									checked={toggles.rental}
									onChange={() =>
										setToggles((prev) => ({ ...prev, rental: !prev.rental }))
									}
								/>
								<span>
									{t.rental}
									{selected.rental.packName ? ` · ${selected.rental.packName}` : ""}
								</span>
							</label>
							<label className="flex items-center gap-2">
								<input
									type="checkbox"
									checked={toggles.skiPass}
									onChange={() =>
										setToggles((prev) => ({ ...prev, skiPass: !prev.skiPass }))
									}
								/>
								<span>
									{t.skiPass}
									{selected.skiPass?.available && selected.skiPass.pricePerDayEur
										? ` · ${formatEur(selected.skiPass.pricePerDayEur, locale)}/d`
										: locale === "en"
											? " · unavailable"
											: " · no disponible"}
								</span>
							</label>
							<label className="flex items-center gap-2">
								<input
									type="checkbox"
									checked={toggles.flights}
									onChange={() =>
										setToggles((prev) => ({ ...prev, flights: !prev.flights }))
									}
								/>
								<span>
									{t.flights}
									{selected.flights?.available &&
									selected.flights.pricePerPersonEur !== null
										? ` · ${formatEur(selected.flights.pricePerPersonEur, locale)}/p`
										: ""}
								</span>
							</label>
						</div>
						{selected.originIata && selected.flights && (
							<p className="mt-2 text-[12px] text-[#64748B]">
								{selected.flights.available &&
								selected.flights.pricePerPersonEur !== null
									? `${formatEur(selected.flights.pricePerPersonEur, locale)}/p`
									: t.directFlights}
								{selected.flights.priceLevel
									? ` · ${selected.flights.priceLevel}`
									: ""}
								{" · "}
								<a
									href={selected.flights.flightsUrl}
									target="_blank"
									rel="noreferrer"
									className="text-[#3185FA]"
								>
									{t.directFlights}
								</a>
							</p>
						)}
						<div className="mt-3 flex flex-wrap gap-2">
							<a
								href={selected.transfer.bookingUrl}
								target="_blank"
								rel="noreferrer"
								className="inline-flex h-9 items-center rounded-full bg-[#3185FA] px-3 text-[12px] font-semibold text-white"
							>
								{t.book}
							</a>
							<a
								href={selected.rental.bookingUrl}
								target="_blank"
								rel="noreferrer"
								className="inline-flex h-9 items-center rounded-full border border-[#3185FA] px-3 text-[12px] font-semibold text-[#3185FA]"
							>
								{t.rentCta}
							</a>
						</div>
					</section>

					<section className="rounded-2xl border border-[#E2E8F0] bg-white p-3">
						<p className="text-[11px] font-semibold tracking-[0.08em] text-[#64748B]">
							{t.slopes}
						</p>
						<p className="mt-2 text-[13px] text-[#0F172A]">
							{selected.pisteKm} {t.km}
							{selected.lifts ? ` · ${selected.lifts} ${t.lifts}` : ""}
						</p>
						<div className="mt-3 space-y-2">
							{(
								[
									["Green", selected.slopes?.greenKm ?? 0, "#22C55E"],
									["Blue", selected.slopes?.blueKm ?? 0, "#3185FA"],
									["Red", selected.slopes?.redKm ?? 0, "#EF4444"],
									["Black", selected.slopes?.blackKm ?? 0, "#0F172A"],
								] as const
							).map(([label, km, color]) => (
								<div key={label}>
									<div className="mb-1 flex justify-between text-[11px] text-[#64748B]">
										<span>{label}</span>
										<span>
											{km} {t.km}
										</span>
									</div>
									<div className="h-2 rounded-full bg-[#F1F5F9]">
										<div
											className="h-2 rounded-full"
											style={{
												width: `${Math.max(6, (km / slopeMax) * 100)}%`,
												background: color,
											}}
										/>
									</div>
								</div>
							))}
						</div>
						<div className="mt-3 grid grid-cols-3 gap-2 text-center text-[11px]">
							<div className="rounded-xl bg-[#F8FAFC] p-2">
								<p className="text-[#64748B]">{t.beginners}</p>
								<p className="font-semibold text-[#0F172A]">
									{fitLabel(selected.beginnerScore ?? 2, locale)}
								</p>
							</div>
							<div className="rounded-xl bg-[#F8FAFC] p-2">
								<p className="text-[#64748B]">{t.apres}</p>
								<p className="font-semibold text-[#0F172A]">
									{fitLabel(selected.apresSkiScore ?? 2, locale)}
								</p>
							</div>
							<div className="rounded-xl bg-[#F8FAFC] p-2">
								<p className="text-[#64748B]">{t.transferFit}</p>
								<p className="font-semibold text-[#0F172A]">
									{fitLabel(
										transferFit(selected.transfer.durationMinutes),
										locale,
									)}
								</p>
							</div>
						</div>
					</section>

					<section className="rounded-2xl border border-[#E2E8F0] bg-white p-3">
						<p className="text-[11px] font-semibold tracking-[0.08em] text-[#64748B]">
							{t.stays}
						</p>
						<form
							className="mt-2 flex gap-2"
							onSubmit={(e) => {
								e.preventDefault();
								void searchStays();
							}}
						>
							<input
								value={stayQuery}
								onChange={(e) => setStayQuery(e.target.value)}
								placeholder={t.searchStay}
								className="h-9 min-w-0 flex-1 rounded-full border border-[#E2E8F0] px-3 text-[12px] text-[#0F172A]"
							/>
							<button
								type="submit"
								className="h-9 rounded-full bg-[#0F172A] px-3 text-[12px] font-medium text-white"
							>
								{t.search}
							</button>
						</form>
						<ul className="mt-2 space-y-1.5">
							{stays.slice(0, 4).map((stay) => (
								<li key={stay.id} className="text-[12px] text-[#0F172A]">
									<p className="font-medium">{stay.name}</p>
									<p className="text-[#64748B]">{stay.address}</p>
								</li>
							))}
						</ul>
						<p className="mt-3 text-[12px] font-medium text-[#0F172A]">
							{selected.rental.shopCount ?? selected.shops?.length ?? 0} {t.shops}
						</p>
						<ul className="mt-1 space-y-1">
							{(selected.shops ?? []).slice(0, 3).map((shop) => (
								<li key={shop.id} className="text-[12px] text-[#64748B]">
									{shop.name}
									{shop.address ? ` · ${shop.address}` : ""}
								</li>
							))}
						</ul>
					</section>
				</div>
			)}
		</div>
	);

	return (
		<section
			className={`flex h-[100dvh] w-full flex-col overflow-hidden bg-[#F8FAFC] text-[#0F172A] ${className ?? ""}`}
		>
			<div className="mx-auto flex h-full w-full max-w-[1440px] flex-col min-[960px]:flex-row">
				<div className="flex h-full w-full flex-col border-[#E2E8F0] min-[960px]:w-[38%] min-[960px]:border-r">
					<div className="flex items-center justify-between px-4 py-3">
						<p className="text-[15px] font-semibold">{t.title}</p>
						<button
							type="button"
							onClick={() => setApisOpen((v) => !v)}
							className="max-w-[70%] truncate rounded-full border border-[#E2E8F0] bg-white px-2.5 py-1 text-[11px] text-[#64748B]"
						>
							{apisOpen ? t.liveApis : "Live APIs"}
						</button>
					</div>
					<div className="alps-scroll min-h-0 flex-1 space-y-3 overflow-y-auto px-4 pb-3">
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
											? "max-w-[85%] rounded-2xl bg-[#0F172A] px-3 py-2 text-[13px] text-white"
											: "text-[13.5px] leading-relaxed"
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
							className="mx-4 mb-2 flex items-center justify-between rounded-full border border-[#E2E8F0] bg-white px-3 py-2 text-left text-[12px] min-[960px]:hidden"
						>
							<span>
								#1 {winner.resortName}
								{winner.perPersonTotalEur
									? ` · ${formatEur(winner.perPersonTotalEur, locale)}/p`
									: ""}
							</span>
							<span className="text-[#3185FA]">{t.viewResorts} ▲</span>
						</button>
					)}
					<form onSubmit={handleSubmit} className="border-t border-[#E2E8F0] px-4 py-3">
						<div className="mb-2 flex flex-wrap gap-1.5">
							{t.examples.map((example) => (
								<button
									key={example}
									type="button"
									onClick={() => void sendQuery(example)}
									className="rounded-full border border-[#E2E8F0] bg-white px-2.5 py-1 text-[11px] text-[#0F172A]"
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
								className="rounded-full bg-[#0F172A] px-2.5 py-1 text-[11px] text-white"
							>
								{t.help}
							</button>
						</div>
						<div className="flex items-center gap-2 rounded-full border border-[#E2E8F0] bg-white py-1.5 pl-4 pr-1.5">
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
								className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#3185FA] text-white disabled:opacity-35"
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

				<div className="hidden h-full flex-1 overflow-y-auto p-4 min-[960px]:block">
					{rankingAndGrid}
				</div>
			</div>

			<dialog
				ref={sheetRef}
				aria-labelledby="sheet-title"
				closedby="any"
				className="m-0 mt-auto w-full max-w-none rounded-t-3xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 min-[960px]:hidden"
				onClose={() => setSheetOpen(false)}
			>
				<div className="mb-3 flex items-center justify-between">
					<h1 id="sheet-title" className="text-[15px] font-semibold">
						{t.ranking}
					</h1>
					<form method="dialog">
						<button className="text-[12px] text-[#64748B]">{t.close}</button>
					</form>
				</div>
				{sheetOpen && rankingAndGrid}
			</dialog>

			<dialog
				ref={dialogRef}
				aria-labelledby="media-title"
				closedby="any"
				className="w-[min(720px,92vw)] rounded-2xl border border-[#E2E8F0] bg-white p-4"
			>
				<div className="mb-3 flex items-center justify-between">
					<h1 id="media-title" className="text-[15px] font-semibold">
						{selected?.resortName}
					</h1>
					<form method="dialog">
						<button className="text-[12px] text-[#64748B]">{t.close}</button>
					</form>
				</div>
				{selected?.pistesVideoId && (
					<iframe
						title={selected.resortName}
						src={youtubeEmbedUrl(selected.pistesVideoId)}
						className="aspect-video w-full rounded-xl"
						allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
						allowFullScreen
					/>
				)}
				<ul className="mt-3 space-y-1 text-[13px]">
					{(selected?.apresSkiSpots ?? []).slice(0, 3).map((spot) => (
						<li key={spot}>{spot}</li>
					))}
				</ul>
			</dialog>
		</section>
	);
}
