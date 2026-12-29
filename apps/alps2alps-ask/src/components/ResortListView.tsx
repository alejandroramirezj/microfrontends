import { ArrowUpRight } from "lucide-react";
import { useMemo, useState } from "react";
import { countryFlag } from "../lib/country";
import { formatTravelDuration } from "../lib/duration";
import {
	evaluateApresFit,
	evaluateSkillFit,
	evaluateTransferFit,
	toneClasses,
} from "../lib/evaluation";
import { cn } from "../lib/utils";
import type { CatalogResortSummary } from "../types";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "./ui/table";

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
	const transferPoints = Math.max(
		0,
		40 - Math.max(0, resort.approxTransferMin - 60) * 0.22,
	);
	const beginnerPoints = resort.beginnerScore * 10;
	const apresPoints = resort.apresSkiScore * 6.5;
	const pistePoints = Math.min(10, resort.pisteKm / 50);
	return transferPoints + beginnerPoints + apresPoints + pistePoints;
}

function sortResorts(
	items: CatalogResortSummary[],
	sortBy: ListSortKey,
): CatalogResortSummary[] {
	return [...items].sort((a, b) => {
		if (sortBy === "recommended") return balancedScore(b) - balancedScore(a);
		if (sortBy === "transfer") return a.approxTransferMin - b.approxTransferMin;
		if (sortBy === "beginners") {
			return (
				b.beginnerScore - a.beginnerScore ||
				a.approxTransferMin - b.approxTransferMin
			);
		}
		if (sortBy === "apres") {
			return (
				b.apresSkiScore - a.apresSkiScore ||
				a.approxTransferMin - b.approxTransferMin
			);
		}
		return b.pisteKm - a.pisteKm;
	});
}

function SlopeMiniBar({
	slopes,
}: {
	slopes: CatalogResortSummary["slopes"];
}) {
	const total = Math.max(
		1,
		slopes.greenKm + slopes.blueKm + slopes.redKm + slopes.blackKm,
	);
	return (
		<div className="mt-1 flex h-1 w-20 overflow-hidden rounded-full bg-slate-100">
			<span
				style={{ width: `${(slopes.greenKm / total) * 100}%` }}
				className="bg-emerald-500"
			/>
			<span
				style={{ width: `${(slopes.blueKm / total) * 100}%` }}
				className="bg-blue-500"
			/>
			<span
				style={{ width: `${(slopes.redKm / total) * 100}%` }}
				className="bg-rose-500"
			/>
			<span
				style={{ width: `${(slopes.blackKm / total) * 100}%` }}
				className="bg-slate-900"
			/>
		</div>
	);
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

	const countries = useMemo(
		() => Array.from(new Set(resorts.map((r) => r.country))).filter(Boolean),
		[resorts],
	);

	const sorted = useMemo(() => {
		const filtered =
			countryFilter === "all"
				? resorts
				: resorts.filter((r) => r.country === countryFilter);
		return sortResorts(filtered, sortBy);
	}, [countryFilter, resorts, sortBy]);

	const visible =
		countryFilter === "all" && !expanded ? sorted.slice(0, 10) : sorted;

	const sortOptions: Array<{ key: ListSortKey; label: string; hint: string }> =
		[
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
		sortOptions.find((o) => o.key === sortBy)?.hint ??
		labels.sortHintRecommended;

	if (loading && resorts.length === 0) {
		return (
			<div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
				{labels.loading}
			</div>
		);
	}

	return (
		<div
			data-mf="resort-list"
			className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs"
		>
			{/* Clean shadcn-style toolbar */}
			<div className="space-y-2.5 border-b border-slate-200 bg-slate-50/50 px-4 py-3">
				<div className="flex flex-wrap items-center justify-between gap-2">
					<div className="inline-flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-0.5">
						{sortOptions.map((opt) => (
							<button
								key={opt.key}
								type="button"
								onClick={() => setSortBy(opt.key)}
								className={cn(
									"rounded-md px-2.5 py-1 text-xs font-medium transition-all",
									sortBy === opt.key
										? "bg-white text-slate-950 shadow-2xs"
										: "text-slate-600 hover:text-slate-900",
								)}
							>
								{opt.label}
							</button>
						))}
					</div>

					<div className="flex flex-wrap items-center gap-1">
						<button
							type="button"
							onClick={() => setCountryFilter("all")}
							className={cn(
								"rounded-md px-2 py-1 text-xs font-medium transition-colors",
								countryFilter === "all"
									? "bg-slate-900 text-white"
									: "text-slate-600 hover:bg-slate-100",
							)}
						>
							{labels.allCountries}
						</button>
						{countries.map((country) => (
							<button
								key={country}
								type="button"
								onClick={() => setCountryFilter(country)}
								className={cn(
									"rounded-md px-2 py-1 text-xs font-medium transition-colors",
									countryFilter === country
										? "bg-slate-900 text-white"
										: "text-slate-600 hover:bg-slate-100",
								)}
							>
								{countryFlag(country)} {country}
							</button>
						))}
					</div>
				</div>
				<p className="text-xs text-slate-500">{activeHint}</p>
			</div>

			<Table>
				<TableHeader>
					<TableRow className="hover:bg-transparent">
						<TableHead className="w-10 text-center">#</TableHead>
						<TableHead>{labels.colResort}</TableHead>
						<TableHead
							className={cn(sortBy === "transfer" && "text-slate-950 font-semibold")}
						>
							{labels.colTransfer}
						</TableHead>
						<TableHead
							className={cn(
								(sortBy === "beginners" || sortBy === "pistes") &&
									"text-slate-950 font-semibold",
							)}
						>
							{labels.colSkill}
						</TableHead>
						<TableHead
							className={cn(sortBy === "apres" && "text-slate-950 font-semibold")}
						>
							{labels.colApres}
						</TableHead>
						<TableHead className="w-8" />
					</TableRow>
				</TableHeader>

				<TableBody>
					{visible.map((resort, idx) => {
						const rank = idx + 1;
						const selected = selectedResortId === resort.id;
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

						return (
							<TableRow
								key={resort.id}
								data-state={selected ? "selected" : undefined}
								onClick={() => onSelectResort(resort)}
								className="group cursor-pointer"
							>
								<TableCell className="text-center">
									<span
										className={cn(
											"text-xs tabular-nums",
											rank === 1
												? "inline-flex h-5 w-5 items-center justify-center rounded-md bg-slate-900 font-semibold text-white"
												: rank <= 3
													? "font-semibold text-slate-900"
													: "text-slate-400",
										)}
									>
										{rank}
									</span>
								</TableCell>

								<TableCell>
									<div className="flex items-center gap-1.5">
										<span className="text-[13px] font-semibold text-slate-900 group-hover:text-[#3185FA]">
											{resort.name}
										</span>
										<span className="text-xs text-slate-400">
											{countryFlag(resort.country)}
										</span>
									</div>
									<p className="text-[11px] text-slate-500 tabular-nums">
										{resort.pisteKm} {labels.km} · {resort.minElevationM}–
										{resort.maxElevationM} m
									</p>
								</TableCell>

								<TableCell>
									<div className="text-[13px] font-medium text-slate-900 tabular-nums">
										{formatTravelDuration(resort.approxTransferMin)}
									</div>
									<div className="flex items-center gap-1.5 text-[11px] text-slate-500">
										<span
											className={cn(
												"h-1.5 w-1.5 rounded-full",
												toneClasses(transfer.tone).dot,
											)}
										/>
										<span>
											{transfer.label} · {resort.airportCode}
										</span>
									</div>
								</TableCell>

								<TableCell>
									<div className="text-[12.5px] font-medium text-slate-900">
										{skill.label}
									</div>
									<SlopeMiniBar slopes={resort.slopes} />
								</TableCell>

								<TableCell>
									<div className="text-[12.5px] font-medium text-slate-900">
										{apres.label}
									</div>
									<p className="max-w-[140px] truncate text-[11px] text-slate-500">
										{apres.detail}
									</p>
								</TableCell>

								<TableCell className="text-right">
									<ArrowUpRight className="ml-auto h-3.5 w-3.5 text-slate-300 transition-colors group-hover:text-[#3185FA]" />
								</TableCell>
							</TableRow>
						);
					})}
				</TableBody>
			</Table>

			{countryFilter === "all" && sorted.length > 10 && (
				<div className="flex items-center justify-between border-t border-slate-100 px-4 py-2.5 text-xs text-slate-500">
					<span>
						{visible.length} / {sorted.length}
					</span>
					<button
						type="button"
						onClick={() => setExpanded((v) => !v)}
						className="font-medium text-slate-900 underline decoration-slate-300 underline-offset-4 hover:text-[#3185FA]"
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
