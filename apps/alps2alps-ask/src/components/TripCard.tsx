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
} from "lucide-react";
import { useState } from "react";
import { cn } from "../lib/utils";
import type { TripOptionCard } from "../types";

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
	const [pax, setPax] = useState<number>(trip.groupSize);
	const [creatingDossier, setCreatingDossier] = useState(false);
	const [dossierUrl, setDossierUrl] = useState<string | null>(null);
	const [copiedLink, setCopiedLink] = useState(false);
	const [imgErr, setImgErr] = useState(false);

	const paxOptions =
		trip.groupSize >= 4 && trip.groupSize <= 6
			? [4, 5, 6]
			: Array.from(new Set([4, 5, 6, trip.groupSize])).sort((a, b) => a - b);

	const transferPerPerson =
		trip.transfer.totalPriceEur !== null
			? Math.round(trip.transfer.totalPriceEur / Math.max(1, pax))
			: null;

	const rentalPerPerson = trip.rental.pricePerPersonEur;
	const stayFlightsTotal =
		trip.stayAndFlights.flightPerPersonEur +
		trip.stayAndFlights.hotelTotalPerPersonEur;

	const totalPerPerson =
		(transferPerPerson ?? 0) + (rentalPerPerson ?? 0) + stayFlightsTotal;

	const durLabel = formatDuration(trip.transfer.durationMinutes);
	const dateLabel = formatDateRange(trip.startDate, trip.endDate, lang);
	const coverPhoto = trip.photoUrl || DEFAULT_ALPINE_PHOTO;
	const isRecommended = Boolean(trip.recommended);

	const snowPill =
		trip.snow.snow7dCm !== null
			? trip.snow.snow7dCm > 0
				? isEn
					? `+${trip.snow.snow7dCm} cm snow`
					: `+${trip.snow.snow7dCm} cm nieve`
				: trip.snow.tempMaxC !== null
					? `${trip.snow.tempMaxC}°C · ${trip.snow.summary}`
					: trip.snow.summary
			: trip.snow.summary;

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
					trips: [{ ...trip, groupSize: pax }],
					deadlineHours: 48,
				}),
			});
			if (!res.ok) throw new Error("Failed");
			const data = (await res.json()) as { url: string };
			setDossierUrl(data.url);
			navigator.clipboard?.writeText(data.url).catch(() => {});
			setCopiedLink(true);
			setTimeout(() => setCopiedLink(false), 2600);
		} catch {
			// ignore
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
				{/* Role Strip: Winner vs Comparative Role */}
				{trip.badgeLabel && (
					<div
						className={cn(
							"flex items-center justify-between px-3 py-1.5 text-[11px] font-semibold tracking-tight",
							isRecommended
								? "bg-[#3185FA] text-white"
								: "border-b border-[var(--mfe-border,rgba(255,255,255,0.08))] bg-[var(--mfe-surface-subtle,rgba(255,255,255,0.04))] text-[var(--mfe-fg-muted,rgba(255,255,255,0.72))]",
						)}
					>
						<span className="truncate">{trip.badgeLabel}</span>
						<span className="shrink-0 opacity-85">{trip.country}</span>
					</div>
				)}

				{/* Compact Alpine Resort Cover Photo (h-28 so all 3 fit in 1 desktop view) */}
				<div
					className="relative h-28 w-full overflow-hidden"
					style={{
						background: "linear-gradient(135deg, #142C52 0%, #2756A0 100%)",
					}}
				>
					{!imgErr && (
						<img
							src={coverPhoto}
							alt={trip.resortName}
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
						<span className="inline-flex max-w-[56%] items-center gap-1 truncate rounded-full bg-white/92 px-2 py-0.5 text-[10.5px] font-semibold text-[#142C52] shadow-xs">
							<Snowflake className="h-2.5 w-2.5 shrink-0 text-[#3185FA]" />
							<span className="truncate">{snowPill}</span>
						</span>
						<span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white/92 px-2 py-0.5 text-[10.5px] font-semibold text-[#142C52] shadow-xs">
							<Car className="h-2.5 w-2.5 shrink-0 text-[#2756A0]" />
							<span>
								{trip.airportCode} · {durLabel}
							</span>
						</span>
					</div>
				</div>

				{/* Compact Card Content */}
				<div className="space-y-2.5 p-3">
					{/* Title + Per-person Total */}
					<div className="flex items-start justify-between gap-2">
						<div className="min-w-0">
							<h3 className="truncate text-[14px] font-semibold leading-tight text-[var(--mfe-fg,#ffffff)]">
								{trip.resortName}
							</h3>
							<p className="mt-0.5 truncate text-[11px] text-[var(--mfe-fg-muted,rgba(255,255,255,0.58))]">
								{trip.region} · {dateLabel}
							</p>
						</div>
						<div className="shrink-0 text-right">
							<div className="text-[15px] font-bold tabular-nums leading-tight text-[#3185FA]">
								~{totalPerPerson} €
								<span className="text-[10.5px] font-medium opacity-85">/p</span>
							</div>
						</div>
					</div>

					{/* Compact 4 / 5 / 6 Group Toggle */}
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
										onClick={() => setPax(n)}
										className={cn(
											"cursor-pointer rounded-full px-2 py-0.5 text-[10.5px] font-medium transition-colors",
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

					{/* 3-Row Breakdown */}
					<div className="divide-y divide-[var(--mfe-border,rgba(255,255,255,0.08))] rounded-xl border border-[var(--mfe-border,rgba(255,255,255,0.1))] bg-[var(--mfe-surface-subtle,rgba(255,255,255,0.04))] px-2.5 text-[11.5px]">
						<div className="flex items-center justify-between gap-1.5 py-1.5">
							<span className="truncate font-medium text-[var(--mfe-fg,#ffffff)]">
								Transfer Alps2Alps
								{trip.transfer.live && trip.transfer.totalPriceEur !== null && (
									<span className="ml-1 text-[10.5px] font-normal text-[var(--mfe-fg-muted,rgba(255,255,255,0.52))]">
										({trip.transfer.totalPriceEur}€)
									</span>
								)}
							</span>
							<span className="shrink-0 font-semibold tabular-nums text-[var(--mfe-fg,#ffffff)]">
								{transferPerPerson !== null ? `${transferPerPerson} €/p` : "—"}
							</span>
						</div>

						<div className="flex items-center justify-between gap-1.5 py-1.5">
							<span className="truncate font-medium text-[var(--mfe-fg,#ffffff)]">
								{isEn ? "Ski rental" : "Alquiler esquís"}
								<span className="ml-1 text-[10.5px] font-normal text-[var(--mfe-fg-muted,rgba(255,255,255,0.52))]">
									({trip.skiDays}d)
								</span>
							</span>
							<span className="shrink-0 font-semibold tabular-nums text-[var(--mfe-fg,#ffffff)]">
								{rentalPerPerson !== null ? `${rentalPerPerson} €/p` : "—"}
							</span>
						</div>

						<div className="flex items-center justify-between gap-1.5 py-1.5">
							<div className="flex min-w-0 items-center gap-1">
								<span className="truncate font-medium text-[var(--mfe-fg,#ffffff)]">
									{isEn ? "Flights + Hotel" : "Vuelos + Hotel"}
								</span>
								<span className="shrink-0 rounded border border-[var(--mfe-border,rgba(255,255,255,0.14))] px-1 py-0.2 text-[9.5px] text-[var(--mfe-fg-muted,rgba(255,255,255,0.6))]">
									{trip.stayAndFlights.source === "serpapi-live"
										? isEn
											? "Live"
											: "En vivo"
										: isEn
											? "Est."
											: "Orient."}
								</span>
							</div>
							<span className="shrink-0 font-semibold tabular-nums text-[var(--mfe-fg,#ffffff)]">
								{trip.stayAndFlights.source === "serpapi-live" ? "" : "~"}
								{stayFlightsTotal} €/p
							</span>
						</div>
					</div>

					{/* Deep Links */}
					<div className="flex items-center justify-between gap-2 text-[11px]">
						<a
							href={trip.stayAndFlights.flightsUrl}
							target="_blank"
							rel="noreferrer"
							className="inline-flex items-center gap-0.5 font-medium text-[#3185FA] hover:underline"
						>
							<span>
								{isEn
									? `Flights ${trip.originIata}→${trip.airportCode}`
									: `Vuelos ${trip.originIata}→${trip.airportCode}`}
							</span>
							<ArrowUpRight className="h-3 w-3" />
						</a>
						<a
							href={trip.stayAndFlights.hotelsUrl}
							target="_blank"
							rel="noreferrer"
							className="inline-flex items-center gap-0.5 font-medium text-[#3185FA] hover:underline"
						>
							<span>{isEn ? "Hotels" : "Hoteles"}</span>
							<ArrowUpRight className="h-3 w-3" />
						</a>
					</div>

					{/* Seasonal Event / Party Highlight + Videos */}
					{trip.matchingEvent && (
						<div className="flex items-center justify-between gap-1.5 rounded-xl border border-[var(--mfe-border,rgba(255,255,255,0.1))] bg-[var(--mfe-surface-subtle,rgba(255,255,255,0.04))] px-2.5 py-1.5 text-[10.5px]">
							<span className="inline-flex min-w-0 items-center gap-1.5 font-medium text-[var(--mfe-fg,#ffffff)]">
								<Music className="h-3 w-3 shrink-0 text-[#3185FA]" />
								<span className="truncate">{trip.matchingEvent.name}</span>
							</span>
							{trip.pistesVideoUrl && (
								<a
									href={trip.pistesVideoUrl}
									target="_blank"
									rel="noreferrer"
									className="inline-flex shrink-0 items-center gap-0.5 font-semibold text-[#3185FA] hover:underline"
								>
									<Play className="h-2.5 w-2.5" />
									<span>{isEn ? "Videos" : "Vídeos"}</span>
								</a>
							)}
						</div>
					)}

					{/* Early Flight Warning OR Short-Transfer Note */}
					{trip.earlyFlightWarning?.triggered ? (
						<div className="flex items-start gap-1.5 rounded-xl border border-[#FF6B4A]/40 bg-[#FF6B4A]/10 px-2.5 py-1.5 text-[10.5px] leading-snug text-[#FF6B4A]">
							<AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" />
							<span>
								{isEn
									? `Early flight: pickup ~${trip.earlyFlightWarning.estimatedPickupTime} for 10:00 flights.`
									: `Vuelo madrugador: recogida ~${trip.earlyFlightWarning.estimatedPickupTime} si sales a las 10:00.`}
							</span>
						</div>
					) : (
						<div className="flex items-start gap-1.5 rounded-xl border border-[#3185FA]/20 bg-[#3185FA]/8 px-2.5 py-1.5 text-[10.5px] leading-snug text-[var(--mfe-fg-muted,rgba(255,255,255,0.72))]">
							<Info className="mt-0.5 h-3 w-3 shrink-0 text-[#3185FA]" />
							<span>
								{isEn
									? `Short transfer (${durLabel}): easy morning return.`
									: `Transfer corto (${durLabel}): vuelta cómoda sin madrugón.`}
							</span>
						</div>
					)}
				</div>
			</div>

			{/* CTAs + Copy WhatsApp */}
			<div className="space-y-1.5 px-3 pb-3 pt-0.5">
				<div className="grid grid-cols-2 gap-1.5">
					<a
						href={trip.transfer.bookingUrl}
						target="_blank"
						rel="noreferrer"
						className="inline-flex items-center justify-center gap-0.5 rounded-xl bg-[#3185FA] px-2.5 py-1.5 text-[11.5px] font-semibold text-white transition-colors hover:bg-[#2756A0]"
					>
						<span>{isEn ? "Transfer" : "Transfer"}</span>
						<ArrowUpRight className="h-3 w-3" />
					</a>
					<a
						href={trip.rental.bookingUrl}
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
									? `Check out our ${trip.resortName} ski trip (${dateLabel}, ~${totalPerPerson} €/p): ${dossierUrl}`
									: `Mirad esta escapada a ${trip.resortName} (${dateLabel}, ~${totalPerPerson} €/p): ${dossierUrl}`,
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
		</article>
	);
}
