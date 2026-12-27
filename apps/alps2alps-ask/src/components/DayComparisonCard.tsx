import { formatEur } from "../lib/money";
import { cn } from "../lib/utils";
import type { DayComparison } from "../types";

export function DayComparisonCard({
	comparison,
	lang,
}: {
	comparison: DayComparison;
	lang: "es" | "en";
}) {
	const isEn = lang === "en";
	return (
		<section className="rounded-xl border border-[var(--mfe-border,rgba(255,255,255,0.12))] p-3">
			<p className="text-[12px] text-[var(--mfe-fg-muted,rgba(255,255,255,0.62))]">
				{comparison.airportCode} → {comparison.resortName}
			</p>
			<div className="mt-2 grid grid-cols-2 gap-1.5">
				{comparison.days.slice(0, 4).map((day) => {
					const cheapest = day.startDate === comparison.cheapestStartDate;
					return (
						<div
							key={day.startDate}
							className={cn(
								"rounded-lg border px-2.5 py-2",
								cheapest
									? "border-[#3185FA] bg-[#3185FA]/10"
									: "border-[var(--mfe-border,rgba(255,255,255,0.1))]",
							)}
						>
							<div className="text-[11px] capitalize text-[var(--mfe-fg-muted,rgba(255,255,255,0.7))]">
								{day.weekdayLabel}
							</div>
							<div className="text-[14px] font-semibold tabular-nums">
								{day.totalPriceEur !== null ? formatEur(day.totalPriceEur, lang) : "—"}
							</div>
						</div>
					);
				})}
			</div>
			{comparison.cheapestBookingUrl && (
				<a
					href={comparison.cheapestBookingUrl}
					target="_blank"
					rel="noreferrer"
					className="mt-2 inline-flex h-9 items-center rounded-full bg-[#3185FA] px-3 text-[12px] font-semibold text-white"
				>
					{isEn ? "Book the cheapest day" : "Reservar el día más barato"}
				</a>
			)}
		</section>
	);
}
