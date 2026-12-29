import { BusFront, Mountain, Sparkles } from "lucide-react";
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

function LevelDots({ level, dotClass }: { level: 1 | 2 | 3; dotClass: string }) {
	return (
		<span className="inline-flex items-center gap-0.5" aria-hidden="true">
			{[1, 2, 3].map((step) => (
				<span
					key={step}
					className={`h-1.5 w-3 rounded-full ${
						step <= level ? dotClass : "bg-black/10"
					}`}
				/>
			))}
		</span>
	);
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
		{
			key: "skill",
			title: labels.skillTitle,
			icon: Mountain,
			eval: skill,
		},
		{
			key: "apres",
			title: labels.apresTitle,
			icon: Sparkles,
			eval: apres,
		},
		{
			key: "transfer",
			title: labels.transferTitle,
			icon: BusFront,
			eval: transfer,
		},
	] as const;

	return (
		<div
			data-mf="resort-scorecard"
			className="grid grid-cols-1 gap-2 sm:grid-cols-3"
		>
			{items.map(({ key, title, icon: Icon, eval: item }) => {
				const tone = toneClasses(item.tone);
				return (
					<div
						key={key}
						className={`flex flex-col justify-between rounded-2xl border px-3.5 py-2.5 ${tone.card}`}
					>
						<div className="flex items-center justify-between gap-2">
							<span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#475569]">
								<Icon className="h-3.5 w-3.5 text-[#334155]" />
								<span>{title}</span>
							</span>
							<LevelDots level={item.level} dotClass={tone.dot} />
						</div>
						<div className="mt-1.5 flex items-baseline justify-between gap-2">
							<span
								className={`inline-flex shrink-0 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-semibold ${tone.badge}`}
							>
								{item.label}
							</span>
							<span className="truncate text-[11px] text-[#475569] tabular-nums">
								{item.detail}
							</span>
						</div>
					</div>
				);
			})}
		</div>
	);
}
