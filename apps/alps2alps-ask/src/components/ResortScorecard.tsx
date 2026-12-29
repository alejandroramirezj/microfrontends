import { ArrowUpRight, BusFront, Mountain, Sparkles } from "lucide-react";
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
		book: string;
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
			className="flex flex-col gap-2 lg:flex-row lg:items-stretch"
		>
			<div className="grid flex-1 grid-cols-1 gap-2 sm:grid-cols-3">
				{items.map(({ key, title, icon: Icon, eval: item }) => {
					const tone = toneClasses(item.tone);
					return (
						<div
							key={key}
							className={`flex flex-col justify-between rounded-2xl border px-3 py-2.5 ${tone.card}`}
						>
							<div className="flex items-center justify-between gap-2">
								<span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#475569]">
									<Icon className="h-3.5 w-3.5 text-[#334155]" />
									<span>{title}</span>
								</span>
								<LevelDots level={item.level} dotClass={tone.dot} />
							</div>
							<div className="mt-1.5 flex flex-col gap-1">
								<span
									className={`inline-flex w-fit whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-semibold ${tone.badge}`}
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

			{trip.transfer.bookingUrl && (
				<a
					href={trip.transfer.bookingUrl}
					target="_blank"
					rel="noreferrer"
					className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-2xl bg-[#3185FA] px-4 py-2.5 text-[12.5px] font-semibold text-white shadow-sm transition-colors hover:bg-[#2563EB]"
				>
					<span>{labels.book}</span>
					<ArrowUpRight className="h-4 w-4" />
				</a>
			)}
		</div>
	);
}
