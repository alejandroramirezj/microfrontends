import {
	AlertTriangle,
	ArrowUpRight,
	Car,
	Check,
	Info,
	Loader2,
	Music,
	Play,
	Share2,
	Snowflake,
	Users,
	Video,
} from "lucide-react";
import { useState } from "react";
import { formatEur, perPerson } from "../lib/money";
import { cn } from "../lib/utils";
import { extractYoutubeId, youtubeThumbUrl } from "../lib/youtube";
import type { QuoteApiResponse, TripOptionCard } from "../types";
import { SlopeMediaDialog, type SlopeMediaKind } from "./SlopeMediaDialog";

const DEFAULT_ALPINE_PHOTO =
	"https://images.unsplash.com/photo-1551524559-8af4e6624178?auto=format&fit=crop&w=900&q=80";

export function formatDuration(minutes: number): string {
	const h = Math.floor(minutes / 60);
	const m = minutes % 60;
	if (h <= 0) return `${m}m`;
	return m > 0 ? `${h}h ${String(m).padStart(2, "0")}m` : `${h}h`;
}

export function formatDateRange(
	start: string,
	end: string,
	lang: "es" | "en",
): string {
	try {
		const locale = lang === "en" ? "en-GB" : "es-ES";
		const fmt = new Intl.DateTimeFormat(locale, {
			day: "numeric",
			month: "short",
		});
		const s = fmt.format(new Date(`${start}T12:00:00Z`));
		const e = fmt.format(new Date(`${end}T12:00:00Z`));
		return `${s} – ${e}`;
	} catch {
		return `${start} – ${end}`;
	}
}

export function TripCard({
	trip,
	lang,
	apiBaseUrl = "",
}: {
	trip: TripOptionCard;
	lang: "es" | "en";
	apiBaseUrl?: string;
}) {
	const isEn = lang === "en";
	const [card, setCard] = useState<TripOptionCard>(trip);
	const [pax, setPax] = useState<number>(trip.groupSize);
	const [requoting, setRequoting] = useState(false);
	const [requoteError, setRequoteError] = useState<string | null>(null);
	const [creatingDossier, setCreatingDossier] = useState(false);
	const [dossierUrl, setDossierUrl] = useState<string | null>(null);
	const [copiedLink, setCopiedLink] = useState(false);
	const [imgErr, setImgErr] = useState(false);
	const [mediaKind, setMediaKind] = useState<SlopeMediaKind | null>(null);
	const pistesVideoId =
		card.pistesVideoId || extractYoutubeId(card.pistesVideoUrl) || "";
	const apresVideoId =
		card.apresSkiVideoId || extractYoutubeId(card.apresSkiVideoUrl) || "";

	const paxOptions =
		card.groupSize >= 4 && card.groupSize <= 6
			? [4, 5, 6]
			: Array.from(new Set([4, 5, 6, card.groupSize])).sort((a, b) => a - b);

	const transferPerPerson =
		card.transfer.totalPriceEur !== null
			? perPerson(card.transfer.totalPriceEur, pax)
			: null;
	const rentalPerPerson = card.rental.pricePerPersonEur;
	const verifiedPerPerson =
		transferPerPerson !== null
			? Math.round((transferPerPerson + (rentalPerPerson ?? 0)) * 100) / 100
			: rentalPerPerson;
	const stayFlightsTotal =
		card.stayAndFlights.flightPerPersonEur +
		card.stayAndFlights.hotelTotalPerPersonEur;

	const durLabel = formatDuration(card.transfer.durationMinutes);
	const dateLabel = formatDateRange(card.startDate, card.endDate, lang);
	const coverPhoto = card.photoUrl || DEFAULT_ALPINE_PHOTO;
	const isRecommended = Boolean(card.recommended) && !card.unavailable;
	const forecastLabel =
		card.snow.forecastLabel ||
		(isEn ? "Next 7 days forecast" : "Previsión próximos 7 días");

	const snowPill =
		card.snow.snow7dCm !== null
			? card.snow.snow7dCm > 0
				? `+${card.snow.snow7dCm} cm · ${forecastLabel}`
				: `${forecastLabel} · ${card.snow.summary}`
			: forecastLabel;

	async function handlePaxChange(nextPax: number) {
		if (nextPax === pax || requoting) return;
		setPax(nextPax);
		setRequoting(true);
		setRequoteError(null);
		try {
			const base = apiBaseUrl.replace(/\/+$/, "");
			const params = new URLSearchParams({
				from: card.airportCode,
				to: card.resortName,
				start: card.startDate,
				end: card.endDate,
				pax: String(nextPax),
				lang,
			});
			const res = await fetch(`${base}/api/quote?${params.toString()}`);
			const data = (await res.json()) as QuoteApiResponse;
			if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
			setCard((prev) => ({
				...prev,
				groupSize: nextPax,
				transfer: data.transfer,
				rental: data.rental,
			}));
		} catch (err) {
			setRequoteError(
				err instanceof Error
					? err.message
					: isEn
						? "Could not re-quote this group size"
						: "No pude recotizar este tamaño de grupo",
			);
		} finally {
			setRequoting(false);
		}
	}

	async function handleCreateDossier() {
		if (creatingDossier) return;
		setCreatingDossier(true);
		try {
			const base = apiBaseUrl.replace(/\/+$/, "");
			const res = await fetch(`${base}/api/trips`, {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					mode: "single",
					lang,
					trips: [{ ...card, groupSize: pax }],
					deadlineHours: 48,
				}),
			});
			const data = (await res.json()) as { url?: string; error?: string };
			if (!res.ok || !data.url) throw new Error(data.error || "Failed");
			setDossierUrl(data.url);
			navigator.clipboard?.writeText(data.url).catch(() => {});
			setCopiedLink(true);
			setTimeout(() => setCopiedLink(false), 2600);
		} catch {
			setRequoteError(
				isEn
					? "Could not create the shareable dossier. Retry."
					: "No pude crear el dossier. Reinténtalo.",
			);
		} finally {
			setCreatingDossier(false);
		}
	}

	return (
		<article
			className={cn(
				"relative flex flex-col justify-between overflow-hidden rounded-2xl border bg-[var(--mfe-surface,#141414)]/92 backdrop-blur-xs transition-colors",
				isRecommended
					? "border-[#3185FA] ring-1 ring-[#3185FA]/45"
					: "border-[var(--mfe-border,rgba(255,255,255,0.12))]",
			)}
		>
			<div>
				{card.badgeLabel && (
					<div
						className={cn(
							"flex items-center justify-between px-3 py-1.5 text-[11px] font-semibold tracking-tight",
							isRecommended
								? "bg-[#3185FA] text-white"
								: card.unavailable
									? "border-b border-[#FF6B4A]/35 bg-[#FF6B4A]/12 text-[#FF6B4A]"
									: "border-b border-[var(--mfe-border,rgba(255,255,255,0.08))] bg-[var(--mfe-surface-subtle,rgba(255,255,255,0.04))] text-[var(--mfe-fg-muted,rgba(255,255,255,0.72))]",
						)}
					>
						<span className="truncate">{card.badgeLabel}</span>
						<span className="shrink-0 opacity-85">{card.country}</span>
					</div>
				)}

				<div
					className="relative h-28 w-full overflow-hidden"
					style={{
						background: "linear-gradient(135deg, #142C52 0%, #2756A0 100%)",
					}}
				>
					{!imgErr && (
						<img
							src={coverPhoto}
							alt={card.resortName}
							loading="lazy"
							onError={() => setImgErr(true)}
							className="h-full w-full object-cover"
						/>
					)}
					<div
						className="pointer-events-none absolute inset-0"
						style={{
							background:
								"linear-gradient(180deg, rgba(20,44,82,0.42) 0%, rgba(20,44,82,0.04) 50%, rgba(20,44,82,0.45) 100%)",
						}}
					/>

					<div className="absolute inset-x-2 top-2 flex items-center justify-between gap-1">
						<span className="inline-flex max-w-[62%] items-center gap-1 truncate rounded-full bg-white/92 px-2 py-0.5 text-[10.5px] font-semibold text-[#142C52] shadow-xs">
							<Snowflake className="h-2.5 w-2.5 shrink-0 text-[#3185FA]" />
							<span className="truncate">{snowPill}</span>
						</span>
						<span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white/92 px-2 py-0.5 text-[10.5px] font-semibold text-[#142C52] shadow-xs">
							<Car className="h-2.5 w-2.5 shrink-0 text-[#2756A0]" />
							<span>
								{card.airportCode} · {durLabel}
							</span>
						</span>
					</div>
				</div>

				<div className="space-y-2.5 p-3">
					<div className="flex items-start justify-between gap-2">
						<div className="min-w-0">
							<h3 className="truncate text-[14px] font-semibold leading-tight text-[var(--mfe-fg,#ffffff)]">
								{card.resortName}
							</h3>
							<p className="mt-0.5 truncate text-[11px] text-[var(--mfe-fg-muted,rgba(255,255,255,0.58))]">
								{card.region} · {dateLabel}
							</p>
						</div>
						<div className="shrink-0 text-right">
							<div className="text-[15px] font-bold tabular-nums leading-tight text-[#3185FA]">
								{verifiedPerPerson !== null
									? formatEur(verifiedPerPerson, lang)
									: "—"}
								<span className="text-[10.5px] font-medium opacity-85">/p</span>
							</div>
							<div className="text-[10px] text-[var(--mfe-fg-muted,rgba(255,255,255,0.55))]">
								{isEn ? "Alps2Alps verified" : "Alps2Alps verificado"}
							</div>
						</div>
					</div>

					<div className="flex items-center justify-between gap-1.5">
						<span className="inline-flex items-center gap-1 text-[11px] text-[var(--mfe-fg-muted,rgba(255,255,255,0.6))]">
							<Users className="h-3 w-3" />
							<span>{isEn ? "Group" : "Grupo"}</span>
						</span>
						<div className="inline-flex rounded-full border border-[var(--mfe-border,rgba(255,255,255,0.12))] bg-[var(--mfe-surface-subtle,rgba(255,255,255,0.05))] p-0.5">
							{paxOptions.map((n) => {
								const active = pax === n;
								return (
									<button
										key={n}
										type="button"
										disabled={requoting}
										onClick={() => void handlePaxChange(n)}
										className={cn(
											"cursor-pointer rounded-full px-2 py-0.5 text-[10.5px] font-medium transition-colors disabled:opacity-50",
											active
												? "bg-[#3185FA] font-semibold text-white"
												: "text-[var(--mfe-fg-muted,rgba(255,255,255,0.65))] hover:text-[var(--mfe-fg,#ffffff)]",
										)}
									>
										{active ? `${n} ${isEn ? "pax" : "amigos"}` : n}
									</button>
								);
							})}
						</div>
					</div>
					{requoting && (
						<p className="text-[10.5px] text-[#3185FA]">
							{isEn ? "Re-quoting live Alps2Alps prices…" : "Recotizando precios Alps2Alps en vivo…"}
						</p>
					)}
					{requoteError && (
						<p className="text-[10.5px] text-[#FF6B4A]">{requoteError}</p>
					)}

					<div className="rounded-xl border border-[#3185FA]/25 bg-[#3185FA]/8 px-2.5 text-[11.5px]">
						<p className="pt-1.5 text-[10px] font-semibold uppercase tracking-wide text-[#3185FA]">
							{isEn ? "Verified Alps2Alps" : "Alps2Alps verificado"}
						</p>
						<div className="flex items-center justify-between gap-1.5 py-1.5">
							<span className="truncate font-medium text-[var(--mfe-fg,#ffffff)]">
								Transfer Alps2Alps
								{card.transfer.live && card.transfer.totalPriceEur !== null && (
									<span className="ml-1 text-[10.5px] font-normal text-[var(--mfe-fg-muted,rgba(255,255,255,0.52))]">
										({formatEur(card.transfer.totalPriceEur, lang)})
									</span>
								)}
							</span>
							<span className="shrink-0 font-semibold tabular-nums text-[var(--mfe-fg,#ffffff)]">
								{transferPerPerson !== null
									? `${formatEur(transferPerPerson, lang)}/p`
									: "—"}
							</span>
						</div>
						<div className="flex items-center justify-between gap-1.5 border-t border-[var(--mfe-border,rgba(255,255,255,0.08))] py-1.5">
							<span className="truncate font-medium text-[var(--mfe-fg,#ffffff)]">
								{isEn ? "Ski rental" : "Alquiler esquís"}
								<span className="ml-1 text-[10.5px] font-normal text-[var(--mfe-fg-muted,rgba(255,255,255,0.52))]">
									({card.skiDays}d)
								</span>
							</span>
							<span className="shrink-0 font-semibold tabular-nums text-[var(--mfe-fg,#ffffff)]">
								{rentalPerPerson !== null
									? `${formatEur(rentalPerPerson, lang)}/p`
									: "—"}
							</span>
						</div>
						{card.skiPass?.available && card.skiPass.pricePerDayEur !== null && (
							<div className="flex items-center justify-between gap-1.5 border-t border-[var(--mfe-border,rgba(255,255,255,0.08))] py-1.5">
								<span className="truncate font-medium text-[var(--mfe-fg,#ffffff)]">
									{card.skiPass.label}
								</span>
								<span className="shrink-0 font-semibold tabular-nums text-[var(--mfe-fg,#ffffff)]">
									{formatEur(card.skiPass.pricePerDayEur, lang)}/
									{isEn ? "day" : "día"}
								</span>
							</div>
						)}
					</div>

					<div className="rounded-xl border border-[var(--mfe-border,rgba(255,255,255,0.1))] bg-[var(--mfe-surface-subtle,rgba(255,255,255,0.04))] px-2.5 text-[11.5px]">
						<p className="pt-1.5 text-[10px] font-semibold uppercase tracking-wide text-[var(--mfe-fg-muted,rgba(255,255,255,0.55))]">
							{isEn ? "Optional estimate" : "Estimación opcional"}
						</p>
						<div className="flex items-center justify-between gap-1.5 py-1.5">
							<div className="flex min-w-0 items-center gap-1">
								<span className="truncate font-medium text-[var(--mfe-fg,#ffffff)]">
									{isEn ? "Flights + Hotel" : "Vuelos + Hotel"}
								</span>
								<span className="shrink-0 rounded border border-[var(--mfe-border,rgba(255,255,255,0.14))] px-1 py-0.2 text-[9.5px] text-[var(--mfe-fg-muted,rgba(255,255,255,0.6))]">
									{card.stayAndFlights.source === "serpapi-live"
										? isEn
											? "Live"
											: "En vivo"
										: isEn
											? "Est."
											: "Orient."}
								</span>
							</div>
							<span className="shrink-0 font-semibold tabular-nums text-[var(--mfe-fg,#ffffff)]">
								{card.stayAndFlights.source === "serpapi-live" ? "" : "~"}
								{formatEur(stayFlightsTotal, lang)}/p
							</span>
						</div>
					</div>

					{card.unavailable && (
						<div className="rounded-xl border border-[#FF6B4A]/40 bg-[#FF6B4A]/10 px-2.5 py-1.5 text-[10.5px] text-[#FF6B4A]">
							{card.transfer.note ||
								(isEn
									? "Live Alps2Alps transfer unavailable for this resort."
									: "Transfer Alps2Alps en vivo no disponible para esta estación.")}
						</div>
					)}

					<div className="flex items-center justify-between gap-2 text-[11px]">
						<a
							href={card.stayAndFlights.flightsUrl}
							target="_blank"
							rel="noreferrer"
							className="inline-flex items-center gap-0.5 font-medium text-[#3185FA] hover:underline"
						>
							<span>
								{card.originIata
									? isEn
										? `Flights ${card.originIata}→${card.airportCode}`
										: `Vuelos ${card.originIata}→${card.airportCode}`
									: isEn
										? `Flights → ${card.airportCode}`
										: `Vuelos → ${card.airportCode}`}
							</span>
							<ArrowUpRight className="h-3 w-3" />
						</a>
						<a
							href={card.stayAndFlights.hotelsUrl}
							target="_blank"
							rel="noreferrer"
							className="inline-flex items-center gap-0.5 font-medium text-[#3185FA] hover:underline"
						>
							<span>{isEn ? "Hotels" : "Hoteles"}</span>
							<ArrowUpRight className="h-3 w-3" />
						</a>
					</div>

					{card.honestTradeoff && (
						<div className="rounded-xl border border-[#FF6B4A]/35 bg-[#FF6B4A]/10 px-2.5 py-1.5 text-[10.5px] leading-snug text-[#FFD2C8]">
							<p className="font-semibold text-[#FF6B4A]">
								{isEn ? "Honest trade-off" : "Pega real"}
							</p>
							<p className="mt-0.5">{card.honestTradeoff}</p>
						</div>
					)}

					{(card.matchingEvents?.length || card.matchingEvent) && (
						<div className="space-y-1 rounded-xl border border-[var(--mfe-border,rgba(255,255,255,0.1))] bg-[var(--mfe-surface-subtle,rgba(255,255,255,0.04))] px-2.5 py-1.5 text-[10.5px]">
							{(card.matchingEvents?.length
								? card.matchingEvents
								: card.matchingEvent
									? [card.matchingEvent]
									: []
							)
								.slice(0, 2)
								.map((ev) => (
									<div key={ev.name} className="flex items-start justify-between gap-1.5">
										<span className="inline-flex min-w-0 items-start gap-1.5 font-medium text-[var(--mfe-fg,#ffffff)]">
											<Music className="mt-0.5 h-3 w-3 shrink-0 text-[#3185FA]" />
											<span>
												<span className="block truncate">{ev.name}</span>
												{ev.datesLabel && (
													<span className="block font-normal text-[var(--mfe-fg-muted,rgba(255,255,255,0.62))]">
														{ev.datesLabel}
													</span>
												)}
											</span>
										</span>
										{ev.sourceUrl && (
											<a
												href={ev.sourceUrl}
												target="_blank"
												rel="noreferrer"
												className="shrink-0 font-semibold text-[#3185FA] hover:underline"
											>
												{isEn ? "Source" : "Fuente"}
											</a>
										)}
									</div>
								))}
						</div>
					)}

					<div className="grid grid-cols-3 gap-1.5">
						<button
							type="button"
							onClick={() => setMediaKind("pistes")}
							className="inline-flex cursor-pointer items-center justify-center gap-1 rounded-xl border border-[var(--mfe-border,rgba(255,255,255,0.12))] bg-[var(--mfe-surface-subtle,rgba(255,255,255,0.04))] px-1.5 py-1.5 text-[10.5px] font-semibold text-[var(--mfe-fg,#ffffff)] hover:border-[#3185FA]"
						>
							<Play className="h-3 w-3 text-[#3185FA]" />
							<span>{isEn ? "Slopes" : "Pistas"}</span>
						</button>
						<button
							type="button"
							onClick={() => setMediaKind("apres")}
							className="inline-flex cursor-pointer items-center justify-center gap-1 rounded-xl border border-[var(--mfe-border,rgba(255,255,255,0.12))] bg-[var(--mfe-surface-subtle,rgba(255,255,255,0.04))] px-1.5 py-1.5 text-[10.5px] font-semibold text-[var(--mfe-fg,#ffffff)] hover:border-[#FF6B4A]"
						>
							<Video className="h-3 w-3 text-[#FF6B4A]" />
							<span>Après</span>
						</button>
						<button
							type="button"
							onClick={() => setMediaKind("webcam")}
							className="inline-flex cursor-pointer items-center justify-center gap-1 rounded-xl border border-[var(--mfe-border,rgba(255,255,255,0.12))] bg-[var(--mfe-surface-subtle,rgba(255,255,255,0.04))] px-1.5 py-1.5 text-[10.5px] font-semibold text-[var(--mfe-fg,#ffffff)] hover:border-[#3185FA]"
						>
							<span>{isEn ? "Webcam" : "Webcam"}</span>
						</button>
					</div>
					{pistesVideoId && (
						<button
							type="button"
							onClick={() => setMediaKind("pistes")}
							className="relative block w-full cursor-pointer overflow-hidden rounded-xl"
						>
							<img
								src={youtubeThumbUrl(pistesVideoId)}
								alt={isEn ? `${card.resortName} slope preview` : `Vista de pistas de ${card.resortName}`}
								className="h-16 w-full object-cover"
							/>
							<span className="absolute inset-0 flex items-center justify-center bg-black/35 text-[11px] font-semibold text-white">
								{isEn ? "Play slope video" : "Reproducir vídeo de pistas"}
							</span>
						</button>
					)}

					{card.earlyFlightWarning?.triggered ? (
						<div className="flex items-start gap-1.5 rounded-xl border border-[#FF6B4A]/40 bg-[#FF6B4A]/10 px-2.5 py-1.5 text-[10.5px] leading-snug text-[#FF6B4A]">
							<AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" />
							<span>
								{isEn
									? `Early pickup: ~${card.earlyFlightWarning.estimatedPickupTime} for a 10:00 return flight.`
									: `Recogida temprana: ~${card.earlyFlightWarning.estimatedPickupTime} si el vuelo de vuelta es a las 10:00.`}
							</span>
						</div>
					) : (
						<div className="flex items-start gap-1.5 rounded-xl border border-[#3185FA]/20 bg-[#3185FA]/8 px-2.5 py-1.5 text-[10.5px] leading-snug text-[var(--mfe-fg-muted,rgba(255,255,255,0.72))]">
							<Info className="mt-0.5 h-3 w-3 shrink-0 text-[#3185FA]" />
							<span>
								{isEn
									? `Transfer ${durLabel}: return pickup after 06:30.`
									: `Transfer ${durLabel}: recogida de vuelta después de las 06:30.`}
							</span>
						</div>
					)}
				</div>
			</div>

			<div className="space-y-1.5 px-3 pb-3 pt-0.5">
				<div className="grid grid-cols-2 gap-1.5">
					<a
						href={card.transfer.live ? card.transfer.bookingUrl : card.transfer.quoteUrl}
						target="_blank"
						rel="noreferrer"
						className="inline-flex items-center justify-center gap-0.5 rounded-xl bg-[#3185FA] px-2.5 py-1.5 text-[11.5px] font-semibold text-white transition-colors hover:bg-[#2756A0]"
					>
						<span>
							{card.transfer.live
								? isEn
									? "Book transfer"
									: "Reservar transfer"
								: isEn
									? "Open quote"
									: "Abrir cotización"}
						</span>
						<ArrowUpRight className="h-3 w-3" />
					</a>
					<a
						href={card.rental.bookingUrl}
						target="_blank"
						rel="noreferrer"
						className="inline-flex items-center justify-center gap-0.5 rounded-xl border border-[#2756A0] px-2.5 py-1.5 text-[11.5px] font-semibold text-[#3185FA] transition-colors hover:bg-[#3185FA]/10"
					>
						<span>{isEn ? "Skis" : "Esquís"}</span>
						<ArrowUpRight className="h-3 w-3" />
					</a>
				</div>
				{dossierUrl ? (
					<div className="grid grid-cols-2 gap-1.5">
						<a
							href={dossierUrl}
							target="_blank"
							rel="noreferrer"
							className="inline-flex items-center justify-center gap-1 rounded-xl border border-[#3185FA] bg-[#3185FA]/12 px-2.5 py-1.5 text-[11px] font-semibold text-[#3185FA] hover:bg-[#3185FA] hover:text-white transition-colors"
						>
							{copiedLink ? (
								<Check className="h-3 w-3" />
							) : (
								<ArrowUpRight className="h-3 w-3" />
							)}
							<span>{isEn ? "Open dossier" : "Abrir dossier"}</span>
						</a>
						<a
							href={`https://wa.me/?text=${encodeURIComponent(
								isEn
									? `Check out our ${card.resortName} ski trip (${dateLabel}, ${verifiedPerPerson !== null ? formatEur(verifiedPerPerson, lang) : "—"} /p Alps2Alps): ${dossierUrl}`
									: `Mirad esta escapada a ${card.resortName} (${dateLabel}, ${verifiedPerPerson !== null ? formatEur(verifiedPerPerson, lang) : "—"}/p Alps2Alps): ${dossierUrl}`,
							)}`}
							target="_blank"
							rel="noreferrer"
							className="inline-flex items-center justify-center gap-1 rounded-xl bg-[#25D366] px-2.5 py-1.5 text-[11px] font-semibold text-[#0b101b] hover:opacity-90"
						>
							<Share2 className="h-3 w-3" />
							<span>WhatsApp</span>
						</a>
					</div>
				) : (
					<button
						type="button"
						onClick={() => void handleCreateDossier()}
						disabled={creatingDossier}
						className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[var(--mfe-border,rgba(255,255,255,0.12))] bg-[var(--mfe-surface-subtle,rgba(255,255,255,0.04))] px-2.5 py-1.5 text-[11px] font-medium text-[var(--mfe-fg,#ffffff)]/85 transition-colors hover:border-[#3185FA] disabled:opacity-50"
					>
						{creatingDossier ? (
							<Loader2 className="h-3 w-3 animate-spin" />
						) : (
							<Share2 className="h-3 w-3 opacity-80" />
						)}
						<span>
							{isEn
								? "Create shareable trip dossier"
								: "Crear dossier y compartir"}
						</span>
					</button>
				)}
			</div>
			<SlopeMediaDialog
				open={mediaKind !== null}
				kind={mediaKind ?? "pistes"}
				title={card.resortName}
				videoId={mediaKind === "apres" ? apresVideoId : pistesVideoId}
				webcamUrl={card.webcamUrl}
				lang={lang}
				onClose={() => setMediaKind(null)}
			/>
		</article>
	);
}
