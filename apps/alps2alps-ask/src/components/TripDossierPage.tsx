import {
	AlertTriangle,
	ArrowUpRight,
	Calendar,
	Car,
	Check,
	Clock,
	Copy,
	Loader2,
	MapPin,
	Mountain,
	Music,
	Plane,
	Play,
	RefreshCw,
	Share2,
	Snowflake,
	Users,
	Video,
} from "lucide-react";
import { type FormEvent, useEffect, useMemo, useState } from "react";
import { cn } from "../lib/utils";
import { formatEur, perPerson } from "../lib/money";
import { extractYoutubeId } from "../lib/youtube";
import type { QuoteApiResponse, StoredTripDossier, TripOptionCard } from "../types";
import { SlopeMediaDialog, type SlopeMediaKind } from "./SlopeMediaDialog";
import { SnowCanvas } from "./SnowCanvas";
import { formatDateRange, formatDuration } from "./TripCard";

function detectUiLang(saved?: "es" | "en" | null): "es" | "en" {
	const params = new URLSearchParams(window.location.search);
	const queryLang = params.get("lang");
	if (queryLang?.toLowerCase().startsWith("en")) return "en";
	if (queryLang?.toLowerCase().startsWith("es")) return "es";
	if (saved === "en" || saved === "es") return saved;
	return "es";
}

function formatCountdown(deadlineIso: string, isEn: boolean): string {
	const diffMs = Date.parse(deadlineIso) - Date.now();
	if (Number.isNaN(diffMs) || diffMs <= 0) {
		return isEn ? "Voting closed" : "Plazo de votación cerrado";
	}
	const totalMins = Math.floor(diffMs / 60000);
	const hours = Math.floor(totalMins / 60);
	const mins = totalMins % 60;
	return isEn
		? `Group closes in ${hours}h ${String(mins).padStart(2, "0")}m`
		: `Cierre del grupo en ${hours}h ${String(mins).padStart(2, "0")}m`;
}

function formatTimeAgo(iso: string, isEn: boolean): string {
	try {
		const d = new Date(iso);
		const hh = String(d.getHours()).padStart(2, "0");
		const mm = String(d.getMinutes()).padStart(2, "0");
		return isEn ? `Quoted live at ${hh}:${mm}` : `Cotizado en vivo a las ${hh}:${mm}`;
	} catch {
		return "";
	}
}

export function TripDossierPage({ tripId }: { tripId: string }) {
	const [dossier, setDossier] = useState<StoredTripDossier | null>(null);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);
	const [activeIdx, setActiveIdx] = useState(0);
	const [pax, setPax] = useState<number>(5);
	const [voterName, setVoterName] = useState("");
	const [voting, setVoting] = useState(false);
	const [refreshing, setRefreshing] = useState(false);
	const [copiedLink, setCopiedLink] = useState(false);
	const [countdown, setCountdown] = useState("");
	const [mediaKind, setMediaKind] = useState<SlopeMediaKind | null>(null);
	const bootLang = useMemo(() => detectUiLang(null), []);

	useEffect(() => {
		let cancelled = false;
		setLoading(true);
		const langHint = detectUiLang(null);
		fetch(`/api/trips/${encodeURIComponent(tripId)}?lang=${langHint}`)
			.then(async (res) => {
				const data = (await res.json()) as StoredTripDossier & { error?: string };
				if (!res.ok) throw new Error(data.error || (langHint === "en" ? "Not found" : "No encontrado"));
				if (!cancelled) {
					setDossier(data);
					if (data.trips[0]?.groupSize) setPax(data.trips[0].groupSize);
				}
			})
			.catch((err) => {
				if (!cancelled) {
					setError(
						err instanceof Error
							? err.message
							: langHint === "en"
								? "Error loading dossier"
								: "Error cargando dossier",
					);
				}
			})
			.finally(() => {
				if (!cancelled) setLoading(false);
			});
		return () => {
			cancelled = true;
		};
	}, [tripId]);

	const uiLang = detectUiLang(dossier?.lang ?? bootLang);
	const isEn = uiLang === "en";

	useEffect(() => {
		if (!dossier) return;
		const tick = () => setCountdown(formatCountdown(dossier.deadlineAt, Boolean(isEn)));
		tick();
		const iv = setInterval(tick, 30000);
		return () => clearInterval(iv);
	}, [dossier, isEn]);

	if (loading) {
		return (
			<main className="flex min-h-screen items-center justify-center bg-[#0b101b] text-white">
				<div className="flex items-center gap-2.5 text-sm text-white/75">
					<Loader2 className="h-4 w-4 animate-spin text-[#3185FA]" />
					<span>
						{bootLang === "en"
							? "Loading trip dossier..."
							: "Cargando dossier del viaje..."}
					</span>
				</div>
			</main>
		);
	}

	if (error || !dossier || dossier.trips.length === 0) {
		return (
			<main className="flex min-h-screen flex-col items-center justify-center bg-[#0b101b] px-6 text-center text-white">
				<h1 className="text-lg font-semibold">
					{bootLang === "en" ? "Dossier not found" : "Dossier no encontrado"}
				</h1>
				<p className="mt-1.5 text-sm text-white/60">
					{error ||
						(bootLang === "en"
							? "This link has expired or does not exist."
							: "Este enlace ha caducado o no existe.")}
				</p>
				<a
					href={bootLang === "en" ? "/?lang=en" : "/"}
					className="mt-5 inline-flex items-center rounded-full bg-[#3185FA] px-4 py-2 text-sm font-semibold text-white hover:bg-[#2756A0]"
				>
					{bootLang === "en" ? "Plan a new trip" : "Crear nueva escapada"}
				</a>
			</main>
		);
	}

	const trip: TripOptionCard = dossier.trips[activeIdx] ?? dossier.trips[0];
	const dateLabel = formatDateRange(trip.startDate, trip.endDate, uiLang);
	const pistesVideoId =
		trip.pistesVideoId || extractYoutubeId(trip.pistesVideoUrl) || "";
	const apresVideoId =
		trip.apresSkiVideoId || extractYoutubeId(trip.apresSkiVideoUrl) || "";
	const durLabel = formatDuration(trip.transfer.durationMinutes);
	const transferPp =
		trip.transfer.totalPriceEur !== null
			? perPerson(trip.transfer.totalPriceEur, pax)
			: null;
	const rentalPp = trip.rental.pricePerPersonEur;
	const stayFlights =
		trip.stayAndFlights.flightPerPersonEur +
		trip.stayAndFlights.hotelTotalPerPersonEur;
	const verifiedPp =
		transferPp !== null
			? Math.round((transferPp + (rentalPp ?? 0)) * 100) / 100
			: rentalPp;
	const forecastLabel =
		trip.snow.forecastLabel ||
		(isEn ? "Next 7 days forecast" : "Previsión próximos 7 días");

	const shareUrl = window.location.href;
	const waText = isEn
		? `Check out our Alps ski trip proposal (${trip.resortName}, ${dateLabel}, ${verifiedPp !== null ? formatEur(verifiedPp, "en") : "—"} /person Alps2Alps) and vote here: ${shareUrl}`
		: `Mirad el dossier de nuestra escapada a ${trip.resortName} (${dateLabel}, ${verifiedPp !== null ? formatEur(verifiedPp, "es") : "—"}/persona Alps2Alps) y votad aquí: ${shareUrl}`;
	const waHref = `https://wa.me/?text=${encodeURIComponent(waText)}`;

	async function handleRefreshPrices() {
		if (refreshing || !dossier) return;
		setRefreshing(true);
		try {
			const res = await fetch(`/api/trips/${encodeURIComponent(dossier.id)}/refresh`, {
				method: "POST",
			});
			if (res.ok) {
				const updated = (await res.json()) as StoredTripDossier;
				setDossier(updated);
			}
		} finally {
			setRefreshing(false);
		}
	}

	async function handleVote(choice: string, e?: FormEvent) {
		if (e) e.preventDefault();
		const cleanName = voterName.trim();
		if (!cleanName || voting || !dossier) return;
		setVoting(true);
		try {
			const res = await fetch(`/api/trips/${encodeURIComponent(dossier.id)}/vote`, {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ name: cleanName, choice }),
			});
			if (res.ok) {
				const updated = (await res.json()) as StoredTripDossier;
				setDossier(updated);
				setVoterName("");
			}
		} finally {
			setVoting(false);
		}
	}

	function handleCopyLink() {
		navigator.clipboard?.writeText(shareUrl).catch(() => {});
		setCopiedLink(true);
		setTimeout(() => setCopiedLink(false), 2200);
	}

	const paxOptions = Array.from(new Set([4, 5, 6, trip.groupSize])).sort(
		(a, b) => a - b,
	);
	const maxDailySnow = Math.max(
		10,
		...(trip.snow.daily?.map((d) => d.snowCm) ?? [10]),
	);

	return (
		<div className="relative min-h-screen overflow-x-hidden bg-[#0b101b] text-white">
			<SnowCanvas enabled density="modal" theme="dark" className="fixed z-0" />

			<div className="relative z-10 mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-10 space-y-6">
				{/* Top Agency Bar */}
				<header className="flex flex-wrap items-center justify-between gap-3">
					<a href="/" className="flex items-center gap-2.5">
						<img
							src="/alps2alps-favicon.png"
							alt="Alps2Alps"
							className="h-9 w-9 rounded-full bg-[#142C52] object-cover p-0.5"
						/>
						<div>
							<div className="text-sm font-semibold leading-tight">
								Alps2Alps · {isEn ? "Group Trip Dossier" : "Dossier de Escapada"}
							</div>
							<div className="text-xs text-white/55">
								{formatTimeAgo(dossier.lastQuotedAt, Boolean(isEn))}
							</div>
						</div>
					</a>

					<div className="flex flex-wrap items-center gap-2">
						<button
							type="button"
							onClick={handleRefreshPrices}
							disabled={refreshing}
							className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-white/85 hover:border-[#3185FA] disabled:opacity-50"
						>
							<RefreshCw
								className={cn("h-3.5 w-3.5", refreshing && "animate-spin")}
							/>
							<span>
								{refreshing
									? isEn
										? "Refreshing..."
										: "Recotizando..."
									: isEn
										? "Refresh live prices"
										: "Recotizar en vivo"}
							</span>
						</button>
						<button
							type="button"
							onClick={handleCopyLink}
							className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-white/85 hover:border-[#3185FA]"
						>
							{copiedLink ? (
								<Check className="h-3.5 w-3.5 text-emerald-400" />
							) : (
								<Copy className="h-3.5 w-3.5" />
							)}
							<span>
								{copiedLink
									? isEn
										? "Link copied"
										: "Enlace copiado"
									: isEn
										? "Copy link"
										: "Copiar enlace"}
							</span>
						</button>
						<a
							href={waHref}
							target="_blank"
							rel="noreferrer"
							className="inline-flex items-center gap-1.5 rounded-full bg-[#25D366] px-3.5 py-1.5 text-xs font-semibold text-[#0b101b] hover:opacity-90"
						>
							<Share2 className="h-3.5 w-3.5" />
							<span>WhatsApp</span>
						</a>
					</div>
				</header>

				{/* Multi-option tabs when comparing 2-3 finalists */}
				{dossier.trips.length > 1 && (
					<div className="flex flex-wrap gap-2">
						{dossier.trips.map((opt, idx) => {
							const votesCount = dossier.votes.filter(
								(v) => v.choice === opt.resortId,
							).length;
							const active = idx === activeIdx;
							return (
								<button
									key={opt.resortId}
									type="button"
									onClick={() => setActiveIdx(idx)}
									className={cn(
										"cursor-pointer rounded-full border px-4 py-2 text-xs font-semibold transition-colors",
										active
											? "border-[#3185FA] bg-[#3185FA] text-white"
											: "border-white/15 bg-white/5 text-white/80 hover:border-white/35",
									)}
								>
									<span>{opt.resortName}</span>
									{opt.recommended && (
										<span className="ml-1.5 opacity-85">
											· {isEn ? "Recommended" : "Recomendada"}
										</span>
									)}
									{votesCount > 0 && (
										<span className="ml-2 rounded-full bg-black/25 px-2 py-0.5 text-[11px]">
											{votesCount}{" "}
											{isEn
												? votesCount === 1
													? "vote"
													: "votes"
												: votesCount === 1
													? "voto"
													: "votos"}
										</span>
									)}
								</button>
							);
						})}
					</div>
				)}

				{/* Editorial Hero Card */}
				<section className="relative overflow-hidden rounded-[24px] border border-white/12 bg-[#111827]">
					<div className="relative h-64 sm:h-72 w-full overflow-hidden">
						{trip.photoUrl && (
							<img
								src={trip.photoUrl}
								alt={trip.resortName}
								className="h-full w-full object-cover"
							/>
						)}
						<div
							className="absolute inset-0"
							style={{
								background:
									"linear-gradient(180deg, rgba(11,16,27,0.35) 0%, rgba(11,16,27,0.88) 100%)",
							}}
						/>

						{/* Countdown + Snow pills */}
						<div className="absolute inset-x-5 top-5 flex flex-wrap items-center justify-between gap-2">
							<span className="inline-flex items-center gap-1.5 rounded-full bg-[#142C52]/90 border border-white/15 px-3 py-1.5 text-xs font-semibold text-white backdrop-blur-md">
								<Clock className="h-3.5 w-3.5 text-[#FF6B4A]" />
								<span>{countdown}</span>
							</span>
							<span className="inline-flex items-center gap-1.5 rounded-full bg-white/92 px-3 py-1.5 text-xs font-semibold text-[#142C52]">
								<Snowflake className="h-3.5 w-3.5 text-[#3185FA]" />
								<span>
									{trip.snow.snow7dCm && trip.snow.snow7dCm > 0
										? `+${trip.snow.snow7dCm} cm · ${forecastLabel}`
										: forecastLabel}
								</span>
							</span>
						</div>

						{/* Hero Bottom Info */}
						<div className="absolute inset-x-5 bottom-5 flex flex-wrap items-end justify-between gap-4">
							<div>
								<p className="text-xs font-medium uppercase tracking-wider text-[#93C5FD]">
									{trip.region} · {trip.country}
								</p>
								<h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight">
									{trip.resortName}
								</h1>
								<div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-white/80">
									<span className="inline-flex items-center gap-1">
										<Calendar className="h-3.5 w-3.5 text-[#3185FA]" />
										{dateLabel} ({trip.nights} {isEn ? "nights" : "noches"})
									</span>
									<span className="inline-flex items-center gap-1">
										<Mountain className="h-3.5 w-3.5 text-[#3185FA]" />
										{trip.pisteKm ? `${trip.pisteKm} km` : ""}{" "}
										{trip.elevationM ? `· ${trip.elevationM} m` : ""}
									</span>
									<span className="inline-flex items-center gap-1">
										<Car className="h-3.5 w-3.5 text-[#3185FA]" />
										{trip.airportCode} · {durLabel}
									</span>
								</div>
							</div>

							<div className="rounded-2xl border border-white/15 bg-[#0b101b]/80 px-4 py-3 text-right backdrop-blur-md">
								<div className="text-2xl font-bold tabular-nums text-[#3185FA]">
									{verifiedPp !== null ? formatEur(verifiedPp, uiLang) : "—"}
									<span className="text-sm font-medium text-white/75">/p</span>
								</div>
								<div className="text-[11px] text-white/60">
									{isEn ? "Verified Alps2Alps" : "Alps2Alps verificado"}
								</div>
								<div className="text-[11px] text-white/60">
									{trip.originLabel
										? isEn
											? `For ${pax} friends from ${trip.originLabel}`
											: `Para ${pax} amigos desde ${trip.originLabel}`
										: isEn
											? `For ${pax} friends · arrive ${trip.airportCode}`
											: `Para ${pax} amigos · llegada ${trip.airportCode}`}
								</div>
							</div>
						</div>
					</div>
				</section>

				{/* Main 2-Column Agency Content */}
				<div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
					{/* Left 7 cols: Timeline + Snow 7-day + Events & Videos */}
					<div className="space-y-6 lg:col-span-7">
						{/* Door-to-Door Timeline */}
						<section className="rounded-2xl border border-white/10 bg-[#121929]/90 p-5 space-y-4">
							<h2 className="text-sm font-semibold tracking-tight">
								{isEn ? "Door-to-door itinerary" : "Recorrido puerta a puerta"}
							</h2>

							<ol className="space-y-3.5 border-l border-white/15 pl-4 text-xs">
								<li className="relative">
									<span className="absolute -left-[21px] top-1 h-2.5 w-2.5 rounded-full bg-[#3185FA]" />
									<div className="flex items-center gap-1.5 font-semibold text-white">
										<Plane className="h-3.5 w-3.5 text-[#3185FA]" />
										<span>
											{isEn ? "Outbound" : "Ida"} ({trip.startDate}) ·{" "}
											{trip.originIata} → {trip.airportCode}
										</span>
									</div>
									<p className="mt-1 text-white/65">
										{isEn
											? `Private Alps2Alps transfer (${trip.transfer.vehicleName || "Minivan"}, ${durLabel}${trip.transfer.distanceKm ? `, ${trip.transfer.distanceKm} km` : ""}) straight to ${trip.resortName} + ski pickup.`
											: `Transfer privado Alps2Alps (${trip.transfer.vehicleName || "Minivan"}, ${durLabel}${trip.transfer.distanceKm ? `, ${trip.transfer.distanceKm} km` : ""}) directo hasta ${trip.resortName} y recogida de esquís.`}
									</p>
								</li>

								<li className="relative">
									<span className="absolute -left-[21px] top-1 h-2.5 w-2.5 rounded-full bg-[#3185FA]" />
									<div className="flex items-center gap-1.5 font-semibold text-white">
										<Snowflake className="h-3.5 w-3.5 text-[#3185FA]" />
										<span>
											{trip.skiDays}{" "}
											{isEn ? "days on the slopes & après-ski" : "días de esquí y après-ski"}
										</span>
									</div>
									<p className="mt-1 text-white/65">{trip.highlight}</p>
								</li>

								<li className="relative">
									<span
										className={cn(
											"absolute -left-[21px] top-1 h-2.5 w-2.5 rounded-full",
											trip.earlyFlightWarning?.triggered
												? "bg-[#FF6B4A]"
												: "bg-emerald-400",
										)}
									/>
									<div className="flex items-center gap-1.5 font-semibold text-white">
										<Car className="h-3.5 w-3.5 text-[#3185FA]" />
										<span>
											{isEn ? "Return" : "Vuelta"} ({trip.endDate}) ·{" "}
											{trip.resortName} → {trip.airportCode}
										</span>
									</div>
									<p className="mt-1 text-white/65">
										{trip.earlyFlightWarning?.triggered
											? trip.earlyFlightWarning.message
											: isEn
												? `Comfortable ${durLabel} transfer back to ${trip.airportCode} with airport buffer included.`
												: `Transfer cómodo de ${durLabel} de vuelta a ${trip.airportCode} con margen de aeropuerto incluido.`}
									</p>
								</li>
							</ol>
						</section>

						{/* 7-Day Live Snow Forecast Chart */}
						{trip.snow.daily && trip.snow.daily.length > 0 && (
							<section className="rounded-2xl border border-white/10 bg-[#121929]/90 p-5 space-y-3">
								<div className="flex items-center justify-between gap-2">
									<h2 className="text-sm font-semibold">
										{forecastLabel}
									</h2>
									<span className="text-[11px] text-white/50">
										{trip.snow.source === "global-ski-forecast"
											? "Global Ski Forecast"
											: "Open-Meteo"}
									</span>
								</div>

								<div className="grid grid-cols-7 gap-2 pt-1">
									{trip.snow.daily.map((d) => {
										const pct = Math.max(
											8,
											Math.round((d.snowCm / maxDailySnow) * 100),
										);
										return (
											<div
												key={d.date}
												className="flex flex-col items-center gap-1.5 rounded-xl border border-white/8 bg-white/3 p-2 text-center"
											>
												<span className="text-[10px] text-white/55">
													{d.date.slice(5)}
												</span>
												<div className="flex h-16 w-full items-end justify-center">
													<div
														className="w-4 rounded-t bg-[#3185FA]"
														style={{ height: `${pct}%` }}
													/>
												</div>
												<span className="text-[11px] font-semibold tabular-nums text-[#93C5FD]">
													{d.snowCm}cm
												</span>
												{d.tempMaxC !== null && (
													<span className="text-[10px] tabular-nums text-white/50">
														{d.tempMaxC}°
													</span>
												)}
											</div>
										);
									})}
								</div>
							</section>
						)}

						{/* Seasonal Event / Party + Videos & Piste Map */}
						<section className="rounded-2xl border border-white/10 bg-[#121929]/90 p-5 space-y-4">
							<h2 className="text-sm font-semibold">
								{isEn
									? "Slopes, après-ski & seasonal highlights"
									: "Pistas, fiestas y ambiente en esas fechas"}
							</h2>

							{trip.honestTradeoff && (
								<div className="rounded-xl border border-[#FF6B4A]/35 bg-[#FF6B4A]/10 p-3 text-xs text-[#FFD2C8]">
									<div className="font-semibold text-[#FF6B4A]">
										{isEn ? "Honest trade-off" : "Pega real"}
									</div>
									<p className="mt-1">{trip.honestTradeoff}</p>
								</div>
							)}

							{(trip.matchingEvents?.length
								? trip.matchingEvents
								: trip.matchingEvent
									? [trip.matchingEvent]
									: []
							).map((ev) => (
								<div
									key={ev.name}
									className="flex items-start gap-2.5 rounded-xl border border-[#3185FA]/35 bg-[#3185FA]/12 p-3 text-xs"
								>
									<Music className="mt-0.5 h-4 w-4 shrink-0 text-[#3185FA]" />
									<div>
										<div className="font-semibold text-white">{ev.name}</div>
										{ev.datesLabel && (
											<p className="mt-0.5 text-white/60">{ev.datesLabel}</p>
										)}
										<p className="mt-0.5 text-white/75">{ev.summary}</p>
										{ev.sourceUrl && (
											<a
												href={ev.sourceUrl}
												target="_blank"
												rel="noreferrer"
												className="mt-1 inline-flex text-[#93C5FD] hover:underline"
											>
												{isEn ? "Official source" : "Fuente oficial"}
											</a>
										)}
									</div>
								</div>
							))}

							{trip.apresSkiSpots && trip.apresSkiSpots.length > 0 && (
								<div className="flex flex-wrap items-center gap-1.5 text-xs">
									<span className="text-white/55">Après-ski top:</span>
									{trip.apresSkiSpots.map((spot) => (
										<span
											key={spot}
											className="rounded-full border border-white/12 bg-white/5 px-2.5 py-1 text-[11px] font-medium text-white/90"
										>
											{spot}
										</span>
									))}
								</div>
							)}

							<div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
								<button
									type="button"
									onClick={() => setMediaKind("pistes")}
									className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-white/12 bg-white/5 px-3 py-2.5 text-xs font-medium text-white hover:border-[#3185FA]"
								>
									<Play className="h-3.5 w-3.5 text-[#3185FA]" />
									<span>{isEn ? "Play slope video" : "Ver vídeo de pistas"}</span>
								</button>
								<button
									type="button"
									onClick={() => setMediaKind("apres")}
									className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-white/12 bg-white/5 px-3 py-2.5 text-xs font-medium text-white hover:border-[#FF6B4A]"
								>
									<Video className="h-3.5 w-3.5 text-[#FF6B4A]" />
									<span>{isEn ? "Play après-ski video" : "Ver vídeo après-ski"}</span>
								</button>
								<button
									type="button"
									onClick={() => setMediaKind("webcam")}
									className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-white/12 bg-white/5 px-3 py-2.5 text-xs font-medium text-white hover:border-[#3185FA]"
								>
									<MapPin className="h-3.5 w-3.5 text-[#3185FA]" />
									<span>{isEn ? "Live webcam" : "Webcam en vivo"}</span>
								</button>
							</div>
							{trip.pisteMapUrl && (
								<a
									href={trip.pisteMapUrl}
									target="_blank"
									rel="noreferrer"
									className="inline-flex items-center gap-1 text-xs font-medium text-[#93C5FD] hover:underline"
								>
									<MapPin className="h-3.5 w-3.5" />
									<span>{isEn ? "Open piste map" : "Abrir mapa de pistas"}</span>
								</a>
							)}
						</section>
					</div>

					{/* Right 5 cols: Cost Split + Live Group Voting + Direct Booking Checklist */}
					<div className="space-y-6 lg:col-span-5">
						{/* Cost Split + Booking Checklist */}
						<section className="rounded-2xl border border-white/12 bg-[#121929]/95 p-5 space-y-4">
							<div className="flex items-center justify-between gap-2">
								<h2 className="text-sm font-semibold">
									{isEn ? "Live cost per person" : "Desglose por persona"}
								</h2>
								<div className="inline-flex rounded-full border border-white/12 bg-white/5 p-0.5">
									{paxOptions.map((n) => (
										<button
											key={n}
											type="button"
											onClick={() => {
												setPax(n);
												void fetch(
													`/api/quote?from=${encodeURIComponent(trip.airportCode)}&to=${encodeURIComponent(trip.resortName)}&start=${trip.startDate}&end=${trip.endDate}&pax=${n}&lang=${uiLang}`,
												)
													.then(async (res) => {
														const data = (await res.json()) as QuoteApiResponse;
														if (!res.ok) return;
														setDossier((prev) => {
															if (!prev) return prev;
															const nextTrips = prev.trips.map((item, idx) =>
																idx === activeIdx
																	? {
																			...item,
																			groupSize: n,
																			transfer: data.transfer,
																			rental: data.rental,
																		}
																	: item,
															);
															return { ...prev, trips: nextTrips };
														});
													})
													.catch(() => {});
											}}
											className={cn(
												"cursor-pointer rounded-full px-2.5 py-0.5 text-[11px] font-medium transition-colors",
												pax === n
													? "bg-[#3185FA] font-semibold text-white"
													: "text-white/65 hover:text-white",
											)}
										>
											{n}
										</button>
									))}
								</div>
							</div>

							<div className="divide-y divide-white/10 rounded-xl border border-white/10 bg-white/3 px-3.5 text-xs">
								<div className="flex items-center justify-between py-2.5">
									<span>
										Transfer Alps2Alps{" "}
										{trip.transfer.totalPriceEur !== null && (
											<span className="text-white/50">
												({formatEur(trip.transfer.totalPriceEur, uiLang)})
											</span>
										)}
									</span>
									<span className="font-semibold tabular-nums">
										{transferPp !== null
											? `${formatEur(transferPp, uiLang)}/p`
											: "—"}
									</span>
								</div>
								<div className="flex items-center justify-between py-2.5">
									<span>
										{isEn ? "Ski rental Alps2Alps" : "Alquiler esquís Alps2Alps"}{" "}
										<span className="text-white/50">({trip.skiDays}d)</span>
									</span>
									<span className="font-semibold tabular-nums">
										{rentalPp !== null
											? `${formatEur(rentalPp, uiLang)}/p`
											: "—"}
									</span>
								</div>
								<div className="flex items-center justify-between py-2.5">
									<span>
										{isEn ? "Flights + Hotel" : "Vuelos + Hotel"}{" "}
										<span className="text-white/50">
											({trip.stayAndFlights.label})
										</span>
									</span>
									<span className="font-semibold tabular-nums">
										~{formatEur(stayFlights, uiLang)}/p
									</span>
								</div>
							</div>

							{trip.earlyFlightWarning?.triggered && (
								<div className="flex items-start gap-2 rounded-xl border border-[#FF6B4A]/40 bg-[#FF6B4A]/10 p-3 text-xs text-[#FF6B4A]">
									<AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
									<span>{trip.earlyFlightWarning.message}</span>
								</div>
							)}

							<div className="space-y-2 pt-1">
								<a
									href={trip.transfer.bookingUrl}
									target="_blank"
									rel="noreferrer"
									className="flex w-full items-center justify-between rounded-xl bg-[#3185FA] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#2756A0]"
								>
									<span>
										1. {isEn ? "Book transfer on Alps2Alps" : "Reservar transfer en Alps2Alps"}
									</span>
									<ArrowUpRight className="h-4 w-4" />
								</a>
								<a
									href={trip.rental.bookingUrl}
									target="_blank"
									rel="noreferrer"
									className="flex w-full items-center justify-between rounded-xl border border-[#3185FA]/50 bg-[#3185FA]/10 px-4 py-2.5 text-xs font-semibold text-[#93C5FD] hover:bg-[#3185FA]/20"
								>
									<span>
										2. {isEn ? "Book ski rental on Alps2Alps" : "Reservar esquís en Alps2Alps"}
									</span>
									<ArrowUpRight className="h-4 w-4" />
								</a>
								<div className="grid grid-cols-2 gap-2">
									<a
										href={trip.stayAndFlights.flightsUrl}
										target="_blank"
										rel="noreferrer"
										className="inline-flex items-center justify-center gap-1 rounded-xl border border-white/12 bg-white/5 px-3 py-2 text-xs font-medium text-white/90 hover:border-[#3185FA]"
									>
										<span>
											3. {isEn ? "Flights" : "Vuelos"} {trip.originIata}→{trip.airportCode}
										</span>
										<ArrowUpRight className="h-3.5 w-3.5" />
									</a>
									<a
										href={trip.stayAndFlights.hotelsUrl}
										target="_blank"
										rel="noreferrer"
										className="inline-flex items-center justify-center gap-1 rounded-xl border border-white/12 bg-white/5 px-3 py-2 text-xs font-medium text-white/90 hover:border-[#3185FA]"
									>
										<span>4. {isEn ? "Hotels" : "Hoteles"}</span>
										<ArrowUpRight className="h-3.5 w-3.5" />
									</a>
								</div>
							</div>
						</section>

						{/* Live Group Confirmation / Voting (persisted in KV) */}
						<section className="rounded-2xl border border-white/12 bg-[#121929]/95 p-5 space-y-4">
							<div className="flex items-center justify-between">
								<h2 className="inline-flex items-center gap-1.5 text-sm font-semibold">
									<Users className="h-4 w-4 text-[#3185FA]" />
									<span>
										{dossier.mode === "compare"
											? isEn
												? "Vote for your favorite resort"
												: "Vota tu estación favorita"
											: isEn
												? "Who's in?"
												: "¿Quién se apunta?"}
									</span>
								</h2>
								<span className="text-xs text-white/60">
									{dossier.votes.length} {isEn ? "responses" : "respuestas"}
								</span>
							</div>

							<form
								onSubmit={(e) =>
									handleVote(
										dossier.mode === "compare" ? trip.resortId : "in",
										e,
									)
								}
								className="space-y-2.5"
							>
								<input
									type="text"
									value={voterName}
									onChange={(e) => setVoterName(e.target.value)}
									placeholder={isEn ? "Your name (e.g. Alex)" : "Tu nombre (ej: Álex)"}
									maxLength={32}
									className="w-full rounded-xl border border-white/15 bg-white/5 px-3.5 py-2 text-xs text-white placeholder:text-white/45 focus:border-[#3185FA] focus:outline-none"
								/>
								{dossier.mode === "compare" ? (
									<button
										type="submit"
										disabled={voting || !voterName.trim()}
										className="w-full cursor-pointer rounded-xl bg-[#3185FA] px-4 py-2 text-xs font-semibold text-white hover:bg-[#2756A0] disabled:opacity-40"
									>
										{isEn
											? `Vote for ${trip.resortName}`
											: `Votar por ${trip.resortName}`}
									</button>
								) : (
									<div className="grid grid-cols-2 gap-2">
										<button
											type="submit"
											disabled={voting || !voterName.trim()}
											className="cursor-pointer rounded-xl bg-[#3185FA] px-3 py-2 text-xs font-semibold text-white hover:bg-[#2756A0] disabled:opacity-40"
										>
											{isEn ? "I'm in!" : "¡Me apunto!"}
										</button>
										<button
											type="button"
											disabled={voting || !voterName.trim()}
											onClick={() => void handleVote("maybe")}
											className="cursor-pointer rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-medium text-white/85 hover:border-white/35 disabled:opacity-40"
										>
											{isEn ? "Other dates" : "Otra fecha / Duda"}
										</button>
									</div>
								)}
							</form>

							{dossier.votes.length > 0 && (
								<ul className="space-y-1.5 pt-1 text-xs">
									{dossier.votes.map((v) => {
										const resortMatch = dossier.trips.find(
											(t) => t.resortId === v.choice,
										);
										const label = resortMatch
											? resortMatch.resortName
											: v.choice === "in"
												? isEn
													? "Confirmed"
													: "Confirmado"
												: isEn
													? "Maybe / other dates"
													: "Duda / otra fecha";
										return (
											<li
												key={`${v.name}-${v.votedAt}`}
												className="flex items-center justify-between rounded-lg bg-white/5 px-3 py-1.5"
											>
												<span className="font-medium text-white">{v.name}</span>
												<span
													className={cn(
														"text-[11px] font-medium",
														v.choice === "maybe"
															? "text-[#FF6B4A]"
															: "text-emerald-400",
													)}
												>
													{label}
												</span>
											</li>
										);
									})}
								</ul>
							)}
						</section>
					</div>
				</div>
			</div>
			<SlopeMediaDialog
				open={mediaKind !== null}
				kind={mediaKind ?? "pistes"}
				title={trip.resortName}
				videoId={mediaKind === "apres" ? apresVideoId : pistesVideoId}
				webcamUrl={trip.webcamUrl}
				lang={uiLang}
				onClose={() => setMediaKind(null)}
			/>
		</div>
	);
}
