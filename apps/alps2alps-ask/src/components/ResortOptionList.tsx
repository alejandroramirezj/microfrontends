import { useState } from "react";
import { formatEur, perPerson } from "../lib/money";
import { cn } from "../lib/utils";
import { youtubeEmbedUrl } from "../lib/youtube";
import type { TripOptionCard } from "../types";
import { formatDuration } from "./TripCard";

function pricePerPerson(trip: TripOptionCard): number | null {
	const transfer =
		trip.transfer.totalPriceEur !== null
			? perPerson(trip.transfer.totalPriceEur, trip.groupSize)
			: null;
	if (transfer === null) return trip.rental.pricePerPersonEur;
	return Math.round((transfer + (trip.rental.pricePerPersonEur ?? 0)) * 100) / 100;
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

export function ResortDetailPanel({
	trip,
	lang,
	focus,
}: {
	trip: TripOptionCard;
	lang: "es" | "en";
	focus?: "video" | "snow" | "events" | "full";
}) {
	const isEn = lang === "en";
	const showAll = !focus || focus === "full";
	const videoId = trip.pistesVideoId || "";
	const transferPp =
		trip.transfer.totalPriceEur !== null
			? perPerson(trip.transfer.totalPriceEur, trip.groupSize)
			: null;

	return (
		<div className="space-y-3 rounded-xl border border-[var(--mfe-border,rgba(255,255,255,0.1))] bg-[var(--mfe-surface-subtle,rgba(255,255,255,0.04))] p-3">
			{(showAll || focus === "snow") && <SnowChart trip={trip} lang={lang} />}

			{(showAll || focus === "events") &&
				(trip.matchingEvents?.length || trip.matchingEvent) && (
					<div className="space-y-1 text-[12px]">
						{(trip.matchingEvents?.length
							? trip.matchingEvents
							: trip.matchingEvent
								? [trip.matchingEvent]
								: []
						)
							.slice(0, 2)
							.map((event) => (
								<p key={event.name}>
									<span className="font-medium">{event.name}</span>
									{event.datesLabel ? ` · ${event.datesLabel}` : ""}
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
							<span>{isEn ? "Transfer total" : "Transfer total"}</span>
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
							href={trip.transfer.live ? trip.transfer.bookingUrl : trip.transfer.quoteUrl}
							target="_blank"
							rel="noreferrer"
							className="inline-flex h-9 items-center rounded-full bg-[#3185FA] px-3 text-[12px] font-semibold text-white"
						>
							{isEn ? "Book transfer" : "Reservar transfer"}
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
}: {
	trips: TripOptionCard[];
	lang: "es" | "en";
}) {
	const isEn = lang === "en";
	const [openId, setOpenId] = useState<string | null>(null);
	const rows = trips.slice(0, 3);

	return (
		<div className="space-y-1.5">
			{rows.map((trip, index) => {
				const open = openId === trip.resortId;
				const price = pricePerPerson(trip);
				return (
					<div key={trip.resortId}>
						<button
							type="button"
							onClick={() => setOpenId(open ? null : trip.resortId)}
							className={cn(
								"flex w-full cursor-pointer items-start justify-between gap-3 rounded-xl border px-3 py-2 text-left",
								trip.recommended
									? "border-[#3185FA]/50 bg-[#3185FA]/8"
									: "border-[var(--mfe-border,rgba(255,255,255,0.1))] bg-[var(--mfe-surface-subtle,rgba(255,255,255,0.04))]",
							)}
						>
							<div className="min-w-0">
								<div className="flex items-center gap-1.5">
									<span className="truncate text-[13px] font-semibold">
										{trip.resortName}
									</span>
									{index === 0 && trip.recommended && (
										<span className="shrink-0 text-[10px] font-medium text-[#3185FA]">
											{isEn ? "Top pick" : "Favorita"}
										</span>
									)}
								</div>
								<p className="mt-0.5 text-[11.5px] leading-snug text-[var(--mfe-fg-muted,rgba(255,255,255,0.62))]">
									{trip.honestTradeoff || trip.highlight}
								</p>
							</div>
							<div className="shrink-0 text-right">
								<div className="text-[13px] font-semibold tabular-nums">
									{price !== null ? `${formatEur(price, lang)}/p` : "—"}
								</div>
								<div className="text-[11px] text-[var(--mfe-fg-muted,rgba(255,255,255,0.58))]">
									{formatDuration(trip.transfer.durationMinutes)}
								</div>
								<div className="text-[10.5px] text-[var(--mfe-fg-muted,rgba(255,255,255,0.5))]">
									{isEn ? "Details ▾" : "Detalles ▾"}
								</div>
							</div>
						</button>
						{open && (
							<div className="mt-1.5">
								<ResortDetailPanel trip={trip} lang={lang} focus="full" />
							</div>
						)}
					</div>
				);
			})}
		</div>
	);
}
