import { ArrowUpRight, BusFront, Mountain, Sparkles } from "lucide-react";
import { useMemo, useState } from "react";
import { formatCountryBadge } from "../lib/country";
import {
	evaluateApresFit,
	evaluateSkillFit,
	evaluateTransferFit,
	toneClasses,
} from "../lib/evaluation";
import type { CatalogResortSummary } from "../types";

export type ListSortKey =
	| "recommended"
	| "transfer"
	| "beginners"
	| "apres"
	| "pistes";

export interface ResortListViewProps {
	resorts: CatalogResortSummary[];
	loading: boolean;
	lang: "es" | "en";
	selectedResortId?: string | null;
	onSelectResort: (resort: CatalogResortSummary) => void;
	labels: {
		sortBy: string;
		sortRecommended: string;
		sortTransfer: string;
		sortBeginners: string;
		sortApres: string;
		sortPistes: string;
		sortHintRecommended: string;
		sortHintTransfer: string;
		sortHintBeginners: string;
		sortHintApres: string;
		sortHintPistes: string;
		colResort: string;
		colTransfer: string;
		colSkill: string;
		colApres: string;
		showAllResorts: string;
		showTopTen: string;
		allCountries: string;
		km: string;
		loading: string;
		inspect: string;
	};
}

function balancedScore(resort: CatalogResortSummary): number {
	// Transfer speed (0..40) + Beginner accessibility (0..30) + Après-ski (0..20) + Piste scale (0..10)
	const transferPoints = Math.max(0, 40 - Math.max(0, resort.approxTransferMin - 60) * 0.22);
	const beginnerPoints = resort.beginnerScore * 10;
	const apresPoints = resort.apresSkiScore * 6.5;
	const pistePoints = Math.min(10, resort.pisteKm / 50);
	return transferPoints + beginnerPoints + apresPoints + pistePoints;
}

function rankBadgeClass(rank: number): string {
	if (rank === 1) return "bg-[#3185FA] text-white shadow-xs";
	if (rank <= 3) return "bg-[#EFF6FF] text-[#1D4ED8] border border-[#BFDBFE]";
	return "bg-[#F1F5F9] text-[#64748B]";
}

export function ResortListView({
	resorts,
	loading,
	lang,
	selectedResortId,
	onSelectResort,
	labels,
}: ResortListViewProps) {
	const [sortBy, setSortBy] = useState<ListSortKey>("recommended");
	const [countryFilter, setCountryFilter] = useState<string>("all");
	const [expanded, setExpanded] = useState(false);

	const countries = useMemo(() => {
		return Array.from(new Set(resorts.map((r) => r.country))).filter(Boolean);
	}, [resorts]);

	const sorted = useMemo(() => {
		const filtered =
			countryFilter === "all"
				? resorts
				: resorts.filter((r) => r.country === countryFilter);

		return [...filtered].sort((a, b) => {
			if (sortBy === "recommended") {
				return balancedScore(b) - balancedScore(a);
			}
			if (sortBy === "transfer") {
				return a.approxTransferMin - b.approxTransferMin;
			}
			if (sortBy === "beginners") {
				const diff = b.beginnerScore - a.beginnerScore;
				if (diff !== 0) return diff;
				return a.approxTransferMin - b.approxTransferMin;
			}
			if (sortBy === "apres") {
				const diff = b.apresSkiScore - a.apresSkiScore;
				if (diff !== 0) return diff;
				return a.approxTransferMin - b.approxTransferMin;
			}
			return b.pisteKm - a.pisteKm;
		});
	}, [countryFilter, resorts, sortBy]);

	const showLimit = countryFilter === "all" && !expanded ? 10 : sorted.length;
	const visible = sorted.slice(0, showLimit);

	const sortButtons: Array<{ key: ListSortKey; label: string; hint: string }> = [
		{
			key: "recommended",
			label: labels.sortRecommended,
			hint: labels.sortHintRecommended,
		},
		{
			key: "transfer",
			label: labels.sortTransfer,
			hint: labels.sortHintTransfer,
		},
		{
			key: "beginners",
			label: labels.sortBeginners,
			hint: labels.sortHintBeginners,
		},
		{
			key: "apres",
			label: labels.sortApres,
			hint: labels.sortHintApres,
		},
		{
			key: "pistes",
			label: labels.sortPistes,
			hint: labels.sortHintPistes,
		},
	];

	const activeHint =
		sortButtons.find((b) => b.key === sortBy)?.hint ?? labels.sortHintRecommended;

	if (loading && resorts.length === 0) {
		return (
			<div className="rounded-2xl border border-[#E2E8F0] bg-white p-6 text-center text-[13px] text-[#64748B]">
				{labels.loading}
			</div>
		);
	}

	return (
		<div
			data-mf="resort-list"
			className="flex flex-col gap-3 rounded-2xl border border-[#E2E8F0] bg-white p-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]"
		>
			<div className="space-y-2 border-b border-[#F1F5F9] pb-3">
				<div className="flex flex-wrap items-center justify-between gap-2">
					<div className="flex flex-wrap items-center gap-1.5">
						<span className="mr-1 text-[11px] font-semibold text-[#64748B]">
							{labels.sortBy}
						</span>
						{sortButtons.map((btn) => (
							<button
								key={btn.key}
								type="button"
								onClick={() => setSortBy(btn.key)}
								className={`rounded-full px-2.5 py-1 text-[11.5px] font-medium transition-colors ${
									sortBy === btn.key
										? "bg-[#0F172A] text-white"
										: "bg-[#F1F5F9] text-[#475569] hover:bg-[#E2E8F0]"
								}`}
							>
								{btn.label}
							</button>
						))}
					</div>

					<div className="flex flex-wrap items-center gap-1">
						<button
							type="button"
							onClick={() => setCountryFilter("all")}
							className={`rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors ${
								countryFilter === "all"
									? "border-[#3185FA] bg-[#EFF6FF] text-[#1D4ED8]"
									: "border-[#E2E8F0] bg-white text-[#475569] hover:border-[#CBD5E1]"
							}`}
						>
							{labels.allCountries} ({resorts.length})
						</button>
						{countries.map((country) => (
							<button
								key={country}
								type="button"
								onClick={() => setCountryFilter(country)}
								className={`rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors ${
									countryFilter === country
										? "border-[#3185FA] bg-[#EFF6FF] text-[#1D4ED8]"
										: "border-[#E2E8F0] bg-white text-[#475569] hover:border-[#CBD5E1]"
								}`}
							>
								{formatCountryBadge(country)}
							</button>
						))}
					</div>
				</div>

				<p className="text-[11.5px] text-[#64748B]">{activeHint}</p>
			</div>

			{/* Aligned column headers for vertical scanning */}
			<div className="hidden items-center justify-between gap-2 px-2 text-[10.5px] font-semibold uppercase tracking-[0.06em] text-[#94A3B8] sm:flex">
				<div className="flex w-[30%] items-center gap-2.5">
					<span className="w-6 text-center">#</span>
					<span>{labels.colResort}</span>
				</div>
				<div className="grid flex-1 grid-cols-3 gap-2">
					<span className={sortBy === "transfer" ? "text-[#3185FA]" : ""}>
						{labels.colTransfer}
					</span>
					<span
						className={
							sortBy === "beginners" || sortBy === "pistes"
								? "text-[#3185FA]"
								: ""
						}
					>
						{labels.colSkill}
					</span>
					<span className={sortBy === "apres" ? "text-[#3185FA]" : ""}>
						{labels.colApres}
					</span>
				</div>
				<span className="w-10" aria-hidden="true" />
			</div>

			<div className="divide-y divide-[#F1F5F9]">
				{visible.map((resort, idx) => {
					const rank = idx + 1;
					const active = selectedResortId === resort.id;
					const transfer = evaluateTransferFit(
						resort.approxTransferMin,
						resort.airportCode,
						lang,
					);
					const skill = evaluateSkillFit(
						resort.beginnerScore,
						resort.slopes,
						lang,
					);
					const apres = evaluateApresFit(
						resort.apresSkiScore,
						resort.apresSkiSpots,
						lang,
					);
					const transferTone = toneClasses(transfer.tone);
					const skillTone = toneClasses(skill.tone);
					const apresTone = toneClasses(apres.tone);
					const slopeTotal = Math.max(
						1,
						resort.slopes.greenKm +
							resort.slopes.blueKm +
							resort.slopes.redKm +
							resort.slopes.blackKm,
					);

					return (
						<button
							key={resort.id}
							type="button"
							onClick={() => onSelectResort(resort)}
							className={`group flex w-full flex-col gap-2 rounded-xl px-2 py-2.5 text-left transition-colors sm:flex-row sm:items-center sm:justify-between ${
								active ? "bg-[#F8FBFF]" : "hover:bg-[#F8FAFC]"
							}`}
						>
							<div className="flex min-w-0 items-center gap-2.5 sm:w-[30%]">
								<span
									className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold tabular-nums ${rankBadgeClass(rank)}`}
								>
									{rank}
								</span>
								<div className="min-w-0">
									<div className="flex items-center gap-1.5">
										<span className="truncate text-[13.5px] font-semibold text-[#0F172A] group-hover:text-[#3185FA]">
											{resort.name}
										</span>
										<span className="shrink-0 text-[11px] text-[#64748B]">
											{formatCountryBadge(resort.country)}
										</span>
									</div>
									<p className="truncate text-[11px] text-[#64748B] tabular-nums">
										{resort.pisteKm} {labels.km} · {resort.minElevationM}–
										{resort.maxElevationM} m
									</p>
								</div>
							</div>

							<div className="grid flex-1 grid-cols-3 gap-2">
								<div
									className={`flex flex-col gap-0.5 rounded-lg px-1.5 py-0.5 ${
										sortBy === "transfer" ? "bg-[#F8FBFF]" : ""
									}`}
								>
									<span
										className={`inline-flex w-fit items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${transferTone.badge}`}
									>
										<BusFront className="h-3 w-3" />
										{transfer.label}
									</span>
									<span className="truncate text-[10.5px] text-[#64748B] tabular-nums">
										{transfer.detail}
									</span>
								</div>

								<div
									className={`flex flex-col gap-1 rounded-lg px-1.5 py-0.5 ${
										sortBy === "beginners" || sortBy === "pistes"
											? "bg-[#F8FBFF]"
											: ""
									}`}
								>
									<span
										className={`inline-flex w-fit items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${skillTone.badge}`}
									>
										<Mountain className="h-3 w-3" />
										{skill.label}
									</span>
									<div className="flex h-1.5 w-full max-w-[110px] overflow-hidden rounded-full bg-[#F1F5F9]">
										<div
											style={{
												width: `${(resort.slopes.greenKm / slopeTotal) * 100}%`,
												background: "#22C55E",
											}}
										/>
										<div
											style={{
												width: `${(resort.slopes.blueKm / slopeTotal) * 100}%`,
												background: "#3185FA",
											}}
										/>
										<div
											style={{
												width: `${(resort.slopes.redKm / slopeTotal) * 100}%`,
												background: "#EF4444",
											}}
										/>
										<div
											style={{
												width: `${(resort.slopes.blackKm / slopeTotal) * 100}%`,
												background: "#0F172A",
											}}
										/>
									</div>
								</div>

								<div
									className={`flex flex-col gap-0.5 rounded-lg px-1.5 py-0.5 ${
										sortBy === "apres" ? "bg-[#F8FBFF]" : ""
									}`}
								>
									<span
										className={`inline-flex w-fit items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${apresTone.badge}`}
									>
										<Sparkles className="h-3 w-3" />
										{apres.label}
									</span>
									<span className="truncate text-[10.5px] text-[#64748B]">
										{apres.detail}
									</span>
								</div>
							</div>

							<span
								className="hidden w-10 shrink-0 items-center justify-end gap-0.5 text-[11px] font-semibold text-[#3185FA] opacity-0 transition-opacity group-hover:opacity-100 sm:inline-flex"
								aria-hidden="true"
							>
								{labels.inspect}
								<ArrowUpRight className="h-3.5 w-3.5" />
							</span>
						</button>
					);
				})}
			</div>

			{countryFilter === "all" && sorted.length > 10 && (
				<div className="flex justify-center pt-1">
					<button
						type="button"
						onClick={() => setExpanded((v) => !v)}
						className="rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-1.5 text-[12px] font-medium text-[#334155] transition-colors hover:border-[#3185FA] hover:text-[#0F172A]"
					>
						{expanded
							? labels.showTopTen
							: `${labels.showAllResorts} ${sorted.length}`}
					</button>
				</div>
			)}
		</div>
	);
}
