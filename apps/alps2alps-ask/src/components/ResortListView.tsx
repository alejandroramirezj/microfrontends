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

export type ListSortKey = "transfer" | "beginners" | "apres" | "pistes";

export interface ResortListViewProps {
	resorts: CatalogResortSummary[];
	loading: boolean;
	lang: "es" | "en";
	selectedResortId?: string | null;
	onSelectResort: (resort: CatalogResortSummary) => void;
	labels: {
		sortBy: string;
		sortTransfer: string;
		sortBeginners: string;
		sortApres: string;
		sortPistes: string;
		allCountries: string;
		km: string;
		loading: string;
		inspect: string;
	};
}

export function ResortListView({
	resorts,
	loading,
	lang,
	selectedResortId,
	onSelectResort,
	labels,
}: ResortListViewProps) {
	const [sortBy, setSortBy] = useState<ListSortKey>("transfer");
	const [countryFilter, setCountryFilter] = useState<string>("all");

	const countries = useMemo(() => {
		const unique = Array.from(new Set(resorts.map((r) => r.country))).filter(
			Boolean,
		);
		return unique;
	}, [resorts]);

	const visible = useMemo(() => {
		const filtered =
			countryFilter === "all"
				? resorts
				: resorts.filter((r) => r.country === countryFilter);

		return [...filtered].sort((a, b) => {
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

	const sortButtons: Array<{ key: ListSortKey; label: string }> = [
		{ key: "transfer", label: labels.sortTransfer },
		{ key: "beginners", label: labels.sortBeginners },
		{ key: "apres", label: labels.sortApres },
		{ key: "pistes", label: labels.sortPistes },
	];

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
			<div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F1F5F9] pb-3">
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

			<div className="divide-y divide-[#F1F5F9]">
				{visible.map((resort) => {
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
							className={`group flex w-full flex-col gap-2 py-2.5 px-2 text-left transition-colors sm:flex-row sm:items-center sm:justify-between rounded-xl ${
								active
									? "bg-[#F8FBFF]"
									: "hover:bg-[#F8FAFC]"
							}`}
						>
							<div className="min-w-0 sm:w-[28%]">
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

							<div className="grid flex-1 grid-cols-3 gap-2">
								<div className="flex flex-col gap-0.5">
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

								<div className="flex flex-col gap-1">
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

								<div className="flex flex-col gap-0.5">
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
								className="hidden shrink-0 items-center gap-0.5 text-[11px] font-semibold text-[#3185FA] opacity-0 transition-opacity group-hover:opacity-100 sm:inline-flex"
								aria-hidden="true"
							>
								{labels.inspect}
								<ArrowUpRight className="h-3.5 w-3.5" />
							</span>
						</button>
					);
				})}
			</div>
		</div>
	);
}
