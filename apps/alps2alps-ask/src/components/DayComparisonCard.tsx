import { ArrowUpRight } from "lucide-react";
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
		<section className="rounded-2xl border border-[#3185FA]/35 bg-[var(--mfe-surface,#141414)]/92 p-3.5">
			<div className="flex flex-wrap items-start justify-between gap-2">
				<div>
					<h3 className="text-[14px] font-semibold text-[var(--mfe-fg,#ffffff)]">
						{isEn ? "Which day is cheapest?" : "¿Qué día me sale mejor?"}
					</h3>
					<p className="mt-0.5 text-[11.5px] text-[var(--mfe-fg-muted,rgba(255,255,255,0.62))]">
						{comparison.airportCode} → {comparison.resortName} · {comparison.groupSize}{" "}
						{isEn ? "people" : "personas"}
						{comparison.vehicleClass ? ` · ${comparison.vehicleClass}` : ""}
					</p>
				</div>
				{comparison.savingsTotalEur !== null && (
					<div className="text-right">
						<div className="text-[13px] font-semibold tabular-nums text-[#3185FA]">
							{isEn ? "Save" : "Ahorro"} {formatEur(comparison.savingsTotalEur, lang)}
						</div>
						<div className="text-[10.5px] text-[var(--mfe-fg-muted,rgba(255,255,255,0.55))]">
							{formatEur(comparison.savingsPerPersonEur ?? 0, lang)}/
							{isEn ? "person" : "persona"}
						</div>
					</div>
				)}
			</div>

			<div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
				{comparison.days.map((day) => {
					const cheapest = day.startDate === comparison.cheapestStartDate;
					return (
						<div
							key={day.startDate}
							className={cn(
								"rounded-xl border px-3 py-2",
								cheapest
									? "border-[#3185FA] bg-[#3185FA]/12"
									: "border-[var(--mfe-border,rgba(255,255,255,0.1))] bg-[var(--mfe-surface-subtle,rgba(255,255,255,0.04))]",
							)}
						>
							<div className="text-[11px] font-medium capitalize text-[var(--mfe-fg-muted,rgba(255,255,255,0.7))]">
								{day.weekdayLabel}
							</div>
							<div className="mt-1 text-[16px] font-bold tabular-nums text-[var(--mfe-fg,#ffffff)]">
								{day.totalPriceEur !== null
									? formatEur(day.totalPriceEur, lang)
									: "—"}
							</div>
							<div className="text-[10.5px] text-[var(--mfe-fg-muted,rgba(255,255,255,0.55))]">
								{day.perPersonEur !== null
									? `${formatEur(day.perPersonEur, lang)}/p`
									: day.error || (isEn ? "Unavailable" : "No disponible")}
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
					className="mt-3 inline-flex items-center gap-1 rounded-xl bg-[#3185FA] px-3 py-1.5 text-[12px] font-semibold text-white hover:bg-[#2756A0]"
				>
					<span>
						{isEn ? "Book the cheapest day" : "Reservar el día más barato"}
					</span>
					<ArrowUpRight className="h-3.5 w-3.5" />
				</a>
			)}
		</section>
	);
}
