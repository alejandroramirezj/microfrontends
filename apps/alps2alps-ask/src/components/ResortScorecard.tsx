import {
	evaluateApresFit,
	evaluateSkillFit,
	evaluateTransferFit,
	toneClasses,
} from "../lib/evaluation";
import type { TripOptionCard } from "../types";

export interface ResortScorecardProps {
	trip: TripOptionCard;
	lang: "es" | "en";
	labels: {
		skillTitle: string;
		apresTitle: string;
		transferTitle: string;
	};
}

export function ResortScorecard({ trip, lang, labels }: ResortScorecardProps) {
	const skill = evaluateSkillFit(trip.beginnerScore, trip.slopes, lang);
	const apres = evaluateApresFit(trip.apresSkiScore, trip.apresSkiSpots, lang);
	const transfer = evaluateTransferFit(
		trip.transfer.durationMinutes,
		trip.airportCode,
		lang,
	);

	const items = [
		{ key: "skill", title: labels.skillTitle, eval: skill },
		{ key: "apres", title: labels.apresTitle, eval: apres },
		{ key: "transfer", title: labels.transferTitle, eval: transfer },
	] as const;

	return (
		<div
			data-mf="resort-scorecard"
			className="grid grid-cols-1 gap-2 sm:grid-cols-3"
		>
			{items.map(({ key, title, eval: item }) => {
				const tone = toneClasses(item.tone);
				return (
					<div
						key={key}
						className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-[12px]"
					>
						<span className="flex min-w-0 items-center gap-1.5 truncate">
							<span className={`h-2 w-2 shrink-0 rounded-full ${tone.dot}`} />
							<span className="text-slate-500">{title}:</span>
							<strong className="truncate font-semibold text-slate-900">
								{item.label}
							</strong>
						</span>
						<span className="shrink-0 text-[11px] text-slate-500 tabular-nums">
							{item.detail}
						</span>
					</div>
				);
			})}
		</div>
	);
}
