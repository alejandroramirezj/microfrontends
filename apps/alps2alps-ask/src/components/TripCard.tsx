import {
	AlertTriangle,
	ArrowUpRight,
	Car,
	Check,
	Copy,
	Info,
	Snowflake,
	Users,
} from "lucide-react";
import { useState } from "react";
import { cn } from "../lib/utils";
import type { TripOptionCard } from "../types";

const RESORT_PHOTOS: Record<string, string> = {
	"val-thorens":
		"https://images.unsplash.com/photo-1551524559-8af4e6624178?auto=format&fit=crop&w=900&q=80",
	chamonix:
		"https://images.unsplash.com/photo-1519681393784-d120267933ba?auto=format&fit=crop&w=900&q=80",
	morzine:
		"https://images.unsplash.com/photo-1605540436563-5bca919ae766?auto=format&fit=crop&w=900&q=80",
	avoriaz:
		"https://images.unsplash.com/photo-1548777123-e216912df7d8?auto=format&fit=crop&w=900&q=80",
	tignes:
		"https://images.unsplash.com/photo-1517299321609-52687d1bc55a?auto=format&fit=crop&w=900&q=80",
	"les-deux-alpes":
		"https://images.unsplash.com/photo-1483921020237-2ff51e8e4b22?auto=format&fit=crop&w=900&q=80",
	"st-anton":
		"https://images.unsplash.com/photo-1491002052546-bf38f186af56?auto=format&fit=crop&w=900&q=80",
	mayrhofen:
		"https://images.unsplash.com/photo-1516912481808-3406841bd33c?auto=format&fit=crop&w=900&q=80",
	livigno:
		"https://images.unsplash.com/photo-1519681393784-d120267933ba?auto=format&fit=crop&w=900&q=80",
};

const DEFAULT_ALPINE_PHOTO =
	"https://images.unsplash.com/photo-1551524559-8af4e6624178?auto=format&fit=crop&w=900&q=80";

function formatDuration(minutes: number): string {
	const h = Math.floor(minutes / 60);
	const m = minutes % 60;
	if (h <= 0) return `${m}m`;
	return m > 0 ? `${h}h ${String(m).padStart(2, "0")}m` : `${h}h`;
}

function formatDateRange(start: string, end: string, lang: "es" | "en"): string {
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
}: {
	trip: TripOptionCard;
	lang: "es" | "en";
}) {
	const isEn = lang === "en";
	const defaultPax =
		trip.groupSize >= 4 && trip.groupSize <= 6 ? trip.groupSize : trip.groupSize;
	const [pax, setPax] = useState<number>(defaultPax);
	const [copied, setCopied] = useState(false);
	const [imgErr, setImgErr] = useState(false);

	// Standard quick options 4 / 5 / 6 (or include current groupSize if outside 4-6)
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
	const coverPhoto = RESORT_PHOTOS[trip.resortId] ?? DEFAULT_ALPINE_PHOTO;

	const snowPill =
		trip.snow.snow7dCm !== null
			? trip.snow.snow7dCm > 0
				? isEn
					? `+${trip.snow.snow7dCm} cm snow (7d)`
					: `+${trip.snow.snow7dCm} cm nieve (7d)`
				: trip.snow.tempMaxC !== null
					? `${trip.snow.tempMaxC}°C · ${trip.snow.summary}`
					: trip.snow.summary
			: trip.snow.summary;

	function handleCopyWhatsApp() {
		const lines = [
			`${trip.resortName} (${trip.country}) · ${dateLabel} · ${pax} ${isEn ? "friends" : "amigos"}`,
			`- ${isEn ? "Airport & transfer" : "Aeropuerto y transfer"}: ${trip.airportCode} (${durLabel})`,
			`- ${isEn ? "Live snow" : "Nieve en vivo"}: ${snowPill}`,
			transferPerPerson !== null
				? `- Transfer Alps2Alps: ${transferPerPerson} €/p (${trip.transfer.totalPriceEur} € ${isEn ? "round-trip" : "i/v"})`
				: `- Transfer Alps2Alps: ${trip.transfer.quoteUrl}`,
			rentalPerPerson !== null
				? `- ${isEn ? "Ski rental Alps2Alps" : "Alquiler esquís Alps2Alps"} (${trip.skiDays}d): ${rentalPerPerson} €/p`
				: `- ${isEn ? "Ski rental Alps2Alps" : "Alquiler esquís Alps2Alps"}: ${trip.rental.quoteUrl}`,
			`- ${isEn ? "Flights + hotel" : "Vuelos + hotel"} (${trip.stayAndFlights.label}): ~${stayFlightsTotal} €/p`,
			`- ${isEn ? "Approx. total" : "Total aprox"}: ${totalPerPerson} €/${isEn ? "person" : "persona"}`,
			trip.earlyFlightWarning?.triggered
				? `- ${trip.earlyFlightWarning.message}`
				: null,
			`${isEn ? "Transfer link" : "Link transfer"}: ${trip.transfer.bookingUrl}`,
			`${isEn ? "Vote for this option?" : "¿Votamos esta opción?"}`,
		].filter(Boolean);

		navigator.clipboard?.writeText(lines.join("\n")).catch(() => {});
		setCopied(true);
		setTimeout(() => setCopied(false), 2200);
	}

	return (
		<article className="flex flex-col justify-between overflow-hidden rounded-2xl border border-[var(--mfe-border,rgba(255,255,255,0.12))] bg-[var(--mfe-surface,#141414)]">
			<div>
				{/* Visual Resort Cover Photo */}
				<div
					className="relative h-36 w-full overflow-hidden"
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
								"linear-gradient(180deg, rgba(20,44,82,0.45) 0%, rgba(20,44,82,0.05) 45%, rgba(20,44,82,0.45) 100%)",
						}}
					/>

					{/* Top frosted data pills: Snow + Transfer duration */}
					<div className="absolute inset-x-2.5 top-2.5 flex items-center justify-between gap-1.5">
						<span className="inline-flex max-w-[58%] items-center gap-1 truncate rounded-full bg-white/92 px-2.5 py-1 text-[11px] font-semibold text-[#142C52] shadow-xs backdrop-blur-sm">
							<Snowflake className="h-3 w-3 shrink-0 text-[#3185FA]" />
							<span className="truncate">{snowPill}</span>
						</span>
						<span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white/92 px-2.5 py-1 text-[11px] font-semibold text-[#142C52] shadow-xs backdrop-blur-sm">
							<Car className="h-3 w-3 shrink-0 text-[#2756A0]" />
							<span>
								{trip.airportCode} · {durLabel}
							</span>
						</span>
					</div>
				</div>

				{/* Card Content */}
				<div className="space-y-3 p-3.5">
					{/* Title + Per-person Total */}
					<div className="flex items-start justify-between gap-2">
						<div className="min-w-0">
							<h3 className="truncate text-[15px] font-semibold leading-tight text-[var(--mfe-fg,#ffffff)]">
								{trip.resortName}
							</h3>
							<p className="mt-0.5 truncate text-[11.5px] text-[var(--mfe-fg-muted,rgba(255,255,255,0.6))]">
								{trip.region} · {dateLabel}
							</p>
						</div>
						<div className="shrink-0 text-right">
							<div className="text-[16px] font-bold tabular-nums leading-tight text-[#3185FA]">
								~{totalPerPerson} €
								<span className="text-[11px] font-medium opacity-85">/p</span>
							</div>
							<div className="text-[10.5px] text-[var(--mfe-fg-muted,rgba(255,255,255,0.55))]">
								{isEn ? "approx. per person" : "aprox. por persona"}
							</div>
						</div>
					</div>

					{/* Interactive Group Size Toggle 4 / 5 / 6 */}
					<div className="flex items-center justify-between gap-2">
						<span className="inline-flex items-center gap-1 text-[11.5px] text-[var(--mfe-fg-muted,rgba(255,255,255,0.6))]">
							<Users className="h-3 w-3" />
							<span>{isEn ? "Split transfer" : "Reparto transfer"}</span>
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
											"cursor-pointer rounded-full px-2.5 py-0.5 text-[11px] font-medium transition-colors",
											active
												? "bg-[#3185FA] font-semibold text-white"
												: "text-[var(--mfe-fg-muted,rgba(255,255,255,0.65))] hover:text-[var(--mfe-fg,#ffffff)]",
										)}
									>
										{active ? `${n} ${isEn ? "friends" : "amigos"}` : n}
									</button>
								);
							})}
						</div>
					</div>

					{/* Transparent Breakdown */}
					<div className="divide-y divide-[var(--mfe-border,rgba(255,255,255,0.08))] rounded-xl border border-[var(--mfe-border,rgba(255,255,255,0.1))] bg-[var(--mfe-surface-subtle,rgba(255,255,255,0.04))] px-3 text-[12px]">
						<div className="flex items-center justify-between gap-2 py-2">
							<div className="min-w-0">
								<span className="font-medium text-[var(--mfe-fg,#ffffff)]">
									Transfer Alps2Alps
								</span>
								{trip.transfer.live && trip.transfer.totalPriceEur !== null && (
									<span className="ml-1 text-[11px] text-[var(--mfe-fg-muted,rgba(255,255,255,0.55))]">
										({trip.transfer.totalPriceEur} € {isEn ? "r/t" : "i/v"})
									</span>
								)}
							</div>
							<span className="shrink-0 font-semibold tabular-nums text-[var(--mfe-fg,#ffffff)]">
								{transferPerPerson !== null
									? `${transferPerPerson} €/p`
									: isEn
										? "Check live"
										: "Ver precio"}
							</span>
						</div>

						<div className="flex items-center justify-between gap-2 py-2">
							<div className="min-w-0">
								<span className="font-medium text-[var(--mfe-fg,#ffffff)]">
									{isEn ? "Ski rental Alps2Alps" : "Alquiler esquís Alps2Alps"}
								</span>
								<span className="ml-1 text-[11px] text-[var(--mfe-fg-muted,rgba(255,255,255,0.55))]">
									({trip.skiDays}d)
								</span>
							</div>
							<span className="shrink-0 font-semibold tabular-nums text-[var(--mfe-fg,#ffffff)]">
								{rentalPerPerson !== null
									? `${rentalPerPerson} €/p`
									: isEn
										? "Check live"
										: "Ver precio"}
							</span>
						</div>

						<div className="flex items-center justify-between gap-2 py-2">
							<div className="min-w-0">
								<span className="font-medium text-[var(--mfe-fg,#ffffff)]">
									{isEn ? "Flights + Hotel" : "Vuelos + Hotel"}
								</span>
								<span className="ml-1.5 inline-block rounded border border-[var(--mfe-border,rgba(255,255,255,0.14))] px-1.5 py-0.5 text-[10px] text-[var(--mfe-fg-muted,rgba(255,255,255,0.6))]">
									{trip.stayAndFlights.label}
								</span>
							</div>
							<span className="shrink-0 font-semibold tabular-nums text-[var(--mfe-fg,#ffffff)]">
								{trip.stayAndFlights.source === "serpapi-live" ? "" : "~"}
								{stayFlightsTotal} €/p
							</span>
						</div>
					</div>

					{/* Direct Google Flights & Hotels Deep Links */}
					<div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11.5px]">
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
							<span>
								{isEn
									? `Hotels in ${trip.resortName}`
									: `Hoteles en ${trip.resortName}`}
							</span>
							<ArrowUpRight className="h-3 w-3" />
						</a>
					</div>

					{/* Early Flight Warning OR Calm Short-Transfer Note */}
					{trip.earlyFlightWarning?.triggered ? (
						<div className="flex items-start gap-2 rounded-xl border border-[#FF6B4A]/40 bg-[#FF6B4A]/10 px-2.5 py-2 text-[11.5px] leading-snug text-[#FF6B4A]">
							<AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
							<span>{trip.earlyFlightWarning.message}</span>
						</div>
					) : (
						<div className="flex items-start gap-2 rounded-xl border border-[#3185FA]/25 bg-[#3185FA]/8 px-2.5 py-2 text-[11.5px] leading-snug text-[var(--mfe-fg-muted,rgba(255,255,255,0.75))]">
							<Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#3185FA]" />
							<span>
								{isEn
									? `Short transfer (${durLabel}) from ${trip.airportCode}: easy morning return flights.`
									: `Transfer corto (${durLabel}) desde ${trip.airportCode}: vuelos de vuelta cómodos sin madrugón extremo.`}
							</span>
						</div>
					)}
				</div>
			</div>

			{/* CTAs + Copy for WhatsApp */}
			<div className="space-y-2 px-3.5 pb-3.5 pt-1">
				<div className="grid grid-cols-2 gap-2">
					<a
						href={trip.transfer.bookingUrl}
						target="_blank"
						rel="noreferrer"
						className="inline-flex items-center justify-center gap-1 rounded-xl bg-[#3185FA] px-3 py-2 text-[12px] font-semibold text-white transition-colors hover:bg-[#2756A0]"
					>
						<span>{isEn ? "Book transfer" : "Reservar transfer"}</span>
						<ArrowUpRight className="h-3.5 w-3.5" />
					</a>
					<a
						href={trip.rental.bookingUrl}
						target="_blank"
						rel="noreferrer"
						className="inline-flex items-center justify-center gap-1 rounded-xl border border-[#2756A0] px-3 py-2 text-[12px] font-semibold text-[#3185FA] transition-colors hover:bg-[#3185FA]/10"
					>
						<span>{isEn ? "Rent skis" : "Alquilar esquís"}</span>
						<ArrowUpRight className="h-3.5 w-3.5" />
					</a>
				</div>
				<button
					type="button"
					onClick={handleCopyWhatsApp}
					className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[var(--mfe-border,rgba(255,255,255,0.12))] bg-[var(--mfe-surface-subtle,rgba(255,255,255,0.04))] px-3 py-1.5 text-[11.5px] font-medium text-[var(--mfe-fg,#ffffff)]/85 transition-colors hover:border-[#3185FA]"
				>
					{copied ? (
						<>
							<Check className="h-3.5 w-3.5 text-emerald-500" />
							<span>
								{isEn
									? "Copied summary for WhatsApp"
									: "Resumen copiado para WhatsApp"}
							</span>
						</>
					) : (
						<>
							<Copy className="h-3.5 w-3.5 opacity-75" />
							<span>
								{isEn
									? "Copy summary for WhatsApp"
									: "Copiar resumen para WhatsApp"}
							</span>
						</>
					)}
				</button>
			</div>
		</article>
	);
}
