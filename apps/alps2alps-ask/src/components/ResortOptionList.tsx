import { useEffect, useRef, useState } from "react";
import { formatEur, perPerson } from "../lib/money";
import { cn } from "../lib/utils";
import { youtubeEmbedUrl } from "../lib/youtube";
import type { ChatSharePayload, TripOptionCard } from "../types";
import { formatDuration } from "./TripCard";

const FALLBACK_PHOTO =
	"https://images.unsplash.com/photo-1551524559-8af4e6624178?auto=format&fit=crop&w=900&q=80";

function pricePerPerson(trip: TripOptionCard): number | null {
	const transfer =
		trip.transfer.totalPriceEur !== null
			? perPerson(trip.transfer.totalPriceEur, trip.groupSize)
			: null;
	if (transfer === null) return trip.rental.pricePerPersonEur;
	return Math.round((transfer + (trip.rental.pricePerPersonEur ?? 0)) * 100) / 100;
}

function cleanCopy(value?: string | null): string {
	if (!value) return "";
	return value
		.replace(/!\[[^\]]*]\([^)]*\)/g, " ")
		.replace(/\[([^\]]+)]\([^)]*\)/g, "$1")
		.replace(/https?:\/\/\S+/gi, " ")
		.replace(/<[^>]+>/g, " ")
		.replace(/\s+/g, " ")
		.trim();
}

function cardVibe(trip: TripOptionCard, lang: "es" | "en"): string {
	if ((trip.pisteKm ?? 0) > 0 && (trip.pisteKm ?? 0) < 180) {
		return lang === "en"
			? `Epic town vibe · smaller ${trip.pisteKm} km area`
			: `Ambiente de pueblo · dominio más compacto (${trip.pisteKm} km)`;
	}
	const highlight = cleanCopy(trip.highlight);
	if (highlight) {
		return highlight.length > 72 ? `${highlight.slice(0, 69).trim()}…` : highlight;
	}
	const tradeoff = cleanCopy(trip.honestTradeoff);
	return tradeoff.length > 72 ? `${tradeoff.slice(0, 69).trim()}…` : tradeoff;
}

function isGenericApresFallback(name: string): boolean {
	const norm = name
		.toLowerCase()
		.normalize("NFD")
		.replace(/[\u0300-\u036f]/g, "");
	return /apres-ski on these dates|apres-ski en estas fechas/.test(norm);
}

function isIsoDate(value?: string): value is string {
	return Boolean(value && /^\d{4}-\d{2}-\d{2}$/.test(value));
}

function eventOnTripDates(
	event: { startDate?: string; endDate?: string; matchesTripDates?: boolean },
	trip: TripOptionCard,
): boolean {
	if (!isIsoDate(event.startDate) || !isIsoDate(event.endDate)) return false;
	if (!isIsoDate(trip.startDate) || !isIsoDate(trip.endDate)) return false;
	return event.startDate <= trip.endDate && event.endDate >= trip.startDate;
}

function listedEvents(trip: TripOptionCard) {
	return (
		trip.matchingEvents?.length
			? trip.matchingEvents
			: trip.matchingEvent
				? [trip.matchingEvent]
				: []
	)
		.map((event) => ({
			...event,
			name: cleanCopy(event.name),
			summary: cleanCopy(event.summary),
			datesLabel: cleanCopy(event.datesLabel),
		}))
		.filter((event) => event.name && !isGenericApresFallback(event.name));
}

function iconicApresLine(trip: TripOptionCard, lang: "es" | "en"): string | null {
	const iconic: Record<string, { en: string; es: string }> = {
		"val-thorens": {
			en: "La Folie Douce · high-energy après-ski",
			es: "La Folie Douce · après-ski de alta energía",
		},
		chamonix: {
			en: "Chambre Neuf · live music après-ski",
			es: "Chambre Neuf · après-ski con música en directo",
		},
		avoriaz: {
			en: "La Folie Douce · daily slope party",
			es: "La Folie Douce · fiesta diaria en pista",
		},
		"st-anton": {
			en: "MooserWirt · legendary après-ski",
			es: "MooserWirt · après-ski legendario",
		},
	};
	const named = iconic[trip.resortId];
	if (named) return named[lang];
	if ((trip.apresSkiScore ?? 0) >= 3 && trip.apresSkiSpots?.[0]) {
		return lang === "en"
			? `${trip.apresSkiSpots[0]} · après-ski`
			: `${trip.apresSkiSpots[0]} · après-ski`;
	}
	return null;
}

function microLine(trip: TripOptionCard, lang: "es" | "en"): string | null {
	const dated = listedEvents(trip).find((event) => eventOnTripDates(event, trip));
	if (dated?.name) {
		return lang === "en"
			? `Après-ski · ${dated.name} on your dates`
			: `Après-ski · ${dated.name} en vuestras fechas`;
	}
	return iconicApresLine(trip, lang);
}

function SnowChart({
	trip,
	lang,
}: {
	trip: TripOptionCard;
	lang: "es" | "en";
}) {
	const days = trip.snow.daily ?? [];
	const max = Math.max(1, ...days.map((day) => day.snowCm));
	if (days.length === 0) {
		return (
			<p className="text-[12px] text-[var(--mfe-fg-muted,rgba(255,255,255,0.62))]">
				{trip.snow.summary}
			</p>
		);
	}
	return (
		<div>
			<p className="mb-1.5 text-[11px] text-[var(--mfe-fg-muted,rgba(255,255,255,0.62))]">
				{trip.snow.forecastLabel ||
					(lang === "en" ? "Next 7 days forecast" : "Previsión próximos 7 días")}
			</p>
			<div className="flex h-16 items-end gap-1">
				{days.map((day) => (
					<div key={day.date} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1">
						<div
							className="w-full rounded-sm bg-[#3185FA]"
							style={{ height: `${Math.max(6, Math.round((day.snowCm / max) * 40))}px` }}
							title={`${day.date}: ${day.snowCm} cm`}
						/>
						<span className="text-[9px] text-[var(--mfe-fg-muted,rgba(255,255,255,0.5))]">
							{day.snowCm}
						</span>
					</div>
				))}
			</div>
		</div>
	);
}

function ResortPhoto({
	src,
	alt,
	topPick,
	topPickLabel,
}: {
	src?: string;
	alt: string;
	topPick?: boolean;
	topPickLabel: string;
}) {
	const [failed, setFailed] = useState(false);
	const photo = !failed && src ? src : FALLBACK_PHOTO;
	return (
		<div className="relative aspect-[16/10] overflow-hidden bg-[#1b3a4b]">
			{failed ? (
				<div
					className="absolute inset-0"
					style={{
						background:
							"linear-gradient(180deg, #8fb7d6 0%, #d7e6f2 42%, #f4f7fb 58%, #c5d5c0 100%)",
					}}
				/>
			) : (
				<img
					src={photo}
					alt={alt}
					className="h-full w-full object-cover"
					loading="lazy"
					decoding="async"
					onError={() => setFailed(true)}
				/>
			)}
			{topPick && (
				<span className="absolute left-2 top-2 rounded-full bg-white/92 px-2 py-0.5 text-[10px] font-semibold text-[#142C52]">
					{topPickLabel}
				</span>
			)}
		</div>
	);
}

export function ResortDetailPanel({
	trip,
	lang,
	focus,
	share,
}: {
	trip: TripOptionCard;
	lang: "es" | "en";
	focus?: "video" | "snow" | "events" | "full";
	share?: ChatSharePayload | null;
}) {
	const isEn = lang === "en";
	const showAll = !focus || focus === "full";
	const videoId = trip.pistesVideoId || trip.apresSkiVideoId || "";
	const transferPp =
		trip.transfer.totalPriceEur !== null
			? perPerson(trip.transfer.totalPriceEur, trip.groupSize)
			: null;
	const events = listedEvents(trip).slice(0, 4);
	const eventsOnDates = events.filter((event) => eventOnTripDates(event, trip));
	const upcomingEvents = events.filter((event) => !eventOnTripDates(event, trip));
	const bookingUrl = trip.transfer.live ? trip.transfer.bookingUrl : trip.transfer.quoteUrl;
	const whatsappUrl =
		share?.whatsappUrl ||
		`https://wa.me/?text=${encodeURIComponent(
			isEn
				? `Vote for ${trip.resortName}: ${bookingUrl}`
				: `Votad ${trip.resortName}: ${bookingUrl}`,
		)}`;

	return (
		<div className="space-y-3 rounded-xl border border-[var(--mfe-border,rgba(255,255,255,0.1))] bg-[var(--mfe-surface-subtle,rgba(255,255,255,0.04))] p-3">
			{(showAll || focus === "snow") && <SnowChart trip={trip} lang={lang} />}

			{(showAll || focus === "events") && eventsOnDates.length > 0 && (
				<div className="space-y-1.5 text-[12px]">
					<p className="text-[11px] font-medium text-[var(--mfe-fg-muted,rgba(255,255,255,0.62))]">
						{isEn ? "Après-ski & Events on your dates" : "Après-ski y eventos en vuestras fechas"}
					</p>
					{eventsOnDates.map((event) => (
						<p key={event.name}>
							<span className="font-medium">{event.name}</span>
							{event.datesLabel ? ` · ${event.datesLabel}` : ""}
							{event.sourceUrl && (
								<>
									{" · "}
									<a
										href={event.sourceUrl}
										target="_blank"
										rel="noreferrer"
										className="text-[#3185FA] no-underline"
										style={{ textDecoration: "none" }}
									>
										{isEn ? "Source" : "Fuente"}
									</a>
								</>
							)}
						</p>
					))}
				</div>
			)}

			{(showAll || focus === "events") && upcomingEvents.length > 0 && (
				<div className="space-y-1.5 text-[12px]">
					<p className="text-[11px] font-medium text-[var(--mfe-fg-muted,rgba(255,255,255,0.62))]">
						{isEn ? "Upcoming this season" : "Próximos esta temporada"}
					</p>
					{upcomingEvents.map((event) => (
						<p key={event.name}>
							<span className="font-medium">{event.name}</span>
							{event.datesLabel ? ` · ${event.datesLabel}` : ""}
							{event.sourceUrl && (
								<>
									{" · "}
									<a
										href={event.sourceUrl}
										target="_blank"
										rel="noreferrer"
										className="text-[#3185FA] no-underline"
										style={{ textDecoration: "none" }}
									>
										{isEn ? "Source" : "Fuente"}
									</a>
								</>
							)}
						</p>
					))}
				</div>
			)}

			{(showAll || focus === "video") && videoId && (
				<div className="overflow-hidden rounded-xl bg-black">
					<iframe
						title={isEn ? `${trip.resortName} slopes` : `Pistas de ${trip.resortName}`}
						src={youtubeEmbedUrl(videoId)}
						className="aspect-video w-full"
						allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
						allowFullScreen
						loading="lazy"
					/>
				</div>
			)}

			{showAll && (
				<>
					<div className="space-y-1 text-[12px]">
						<div className="flex justify-between gap-2">
							<span>{isEn ? "Transfer total" : "Total del transfer"}</span>
							<span className="tabular-nums">
								{trip.transfer.totalPriceEur !== null
									? formatEur(trip.transfer.totalPriceEur, lang)
									: "—"}
							</span>
						</div>
						<div className="flex justify-between gap-2">
							<span>{isEn ? "Ski rental / person" : "Alquiler / persona"}</span>
							<span className="tabular-nums">
								{trip.rental.pricePerPersonEur !== null
									? formatEur(trip.rental.pricePerPersonEur, lang)
									: "—"}
							</span>
						</div>
						{trip.skiPass?.available && trip.skiPass.pricePerDayEur !== null && (
							<div className="flex justify-between gap-2">
								<span>{isEn ? "Ski pass / day" : "Forfait / día"}</span>
								<span className="tabular-nums">
									{formatEur(trip.skiPass.pricePerDayEur, lang)}
								</span>
							</div>
						)}
						{transferPp !== null && (
							<p className="text-[11px] text-[var(--mfe-fg-muted,rgba(255,255,255,0.58))]">
								{isEn
									? `${formatEur(transferPp, lang)} transfer per person`
									: `${formatEur(transferPp, lang)} de transfer por persona`}
							</p>
						)}
					</div>
					<div className="flex flex-wrap gap-1.5">
						<a
							href={whatsappUrl}
							target="_blank"
							rel="noreferrer"
							className="inline-flex h-9 items-center rounded-full bg-[#25D366] px-3 text-[12px] font-semibold text-[#0b101b]"
						>
							{isEn ? "WhatsApp vote" : "Votar en WhatsApp"}
						</a>
						<a
							href={bookingUrl}
							target="_blank"
							rel="noreferrer"
							className="inline-flex h-9 items-center rounded-full bg-[#3185FA] px-3 text-[12px] font-semibold text-white"
						>
							{isEn ? "Book on Alps2Alps" : "Reservar en Alps2Alps"}
						</a>
						<a
							href={trip.rental.bookingUrl}
							target="_blank"
							rel="noreferrer"
							className="inline-flex h-9 items-center rounded-full border border-[var(--mfe-border,rgba(255,255,255,0.14))] px-3 text-[12px] font-semibold"
						>
							{isEn ? "Ski rental" : "Alquiler"}
						</a>
					</div>
				</>
			)}
		</div>
	);
}

export function ResortOptionList({
	trips,
	lang,
	share,
}: {
	trips: TripOptionCard[];
	lang: "es" | "en";
	share?: ChatSharePayload | null;
}) {
	const isEn = lang === "en";
	const [openId, setOpenId] = useState<string | null>(null);
	const detailRef = useRef<HTMLDivElement | null>(null);
	const rows = trips.slice(0, 3);
	const openTrip = rows.find((trip) => trip.resortId === openId) ?? null;

	useEffect(() => {
		if (openId && detailRef.current) {
			detailRef.current.scrollIntoView({ block: "nearest", behavior: "smooth" });
		}
	}, [openId]);

	return (
		<div className="@container space-y-2">
			<div
				className="alps-gallery flex snap-x snap-mandatory gap-2 overflow-x-auto pb-1 @min-[520px]:grid @min-[520px]:grid-cols-3 @min-[520px]:overflow-visible @min-[520px]:pb-0"
				role="region"
				aria-roledescription="carousel"
				aria-label={isEn ? "Resort photo cards" : "Tarjetas de estaciones"}
			>
				{rows.map((trip, index) => {
					const open = openId === trip.resortId;
					const price = pricePerPerson(trip);
					const vibe = cardVibe(trip, lang);
					const micro = microLine(trip, lang);
					return (
						<button
							key={trip.resortId}
							type="button"
							aria-pressed={open}
							aria-label={`${trip.resortName}, ${index + 1} of ${rows.length}`}
							onClick={() => setOpenId(open ? null : trip.resortId)}
							className={cn(
								"w-[78%] shrink-0 snap-start overflow-hidden rounded-xl border text-left @min-[520px]:w-auto",
								open || (index === 0 && trip.recommended)
									? "border-[#3185FA]/50"
									: "border-[var(--mfe-border,rgba(255,255,255,0.1))]",
								"bg-[var(--mfe-surface-subtle,rgba(255,255,255,0.04))]",
							)}
						>
							<ResortPhoto
								src={trip.photoUrl}
								alt=""
								topPick={index === 0 && Boolean(trip.recommended)}
								topPickLabel={isEn ? "Top pick" : "Favorita"}
							/>
							<div className="space-y-1 px-2.5 py-2">
								<p className="text-[12.5px] font-semibold leading-tight">
									{trip.resortName}
								</p>
								<p className="text-[11.5px] font-medium tabular-nums text-[var(--mfe-fg-muted,rgba(255,255,255,0.62))]">
									{price !== null ? `${formatEur(price, lang)}/p` : "—"}
									{" · "}
									{formatDuration(trip.transfer.durationMinutes)}
								</p>
								<p className="text-[11.5px] leading-snug text-[var(--mfe-fg-muted,rgba(255,255,255,0.7))]">
									{vibe}
								</p>
								{micro && (
									<p className="text-[10.5px] leading-snug text-[var(--mfe-fg-muted,rgba(255,255,255,0.55))]">
										{micro}
									</p>
								)}
							</div>
						</button>
					);
				})}
			</div>
			{openTrip && (
				<div ref={detailRef}>
					<ResortDetailPanel trip={openTrip} lang={lang} focus="full" share={share} />
				</div>
			)}
		</div>
	);
}
