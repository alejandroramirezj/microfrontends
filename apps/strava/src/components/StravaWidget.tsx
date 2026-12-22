import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

interface BucketPoint {
	label: string;
	km: number;
	count: number;
}

interface StravaStatsResponse {
	source: "strava-live" | "demo";
	period: "week" | "month" | "year";
	sport: string;
	totalKm: number;
	totalActivities: number;
	totalElevationM: number;
	buckets: BucketPoint[];
	latest: {
		name: string;
		km: number;
		pace: string;
		date: string;
		sport: string;
		polyline: Array<[number, number]>;
	} | null;
}

export interface StravaWidgetProps {
	apiBaseUrl?: string;
	embedded?: boolean;
	className?: string;
	period?: string;
	sport?: string;
	lang?: string;
}

const SPORT_LABELS_ES: Record<string, string> = {
	all: "Strava",
	run: "Running",
	ride: "Ciclismo",
	walk: "Caminata",
	swim: "Natación",
};

const SPORT_LABELS_EN: Record<string, string> = {
	all: "Strava",
	run: "Running",
	ride: "Cycling",
	walk: "Walking",
	swim: "Swimming",
};

function formatKm(km: number, isEn: boolean): string {
	const sep = isEn ? "." : ",";
	if (km >= 1000) {
		return `${(km / 1000).toFixed(1).replace(/\.0$/, "").replace(".", sep)}K`;
	}
	return km >= 100
		? Math.round(km).toLocaleString(isEn ? "en-US" : "es-ES")
		: km.toFixed(1).replace(/\.0$/, "").replace(".", sep);
}

export function StravaWidget({
	apiBaseUrl = "",
	embedded = false,
	className,
	period: initialPeriod = "year",
	sport = "all",
	lang,
}: StravaWidgetProps) {
	const isEn = Boolean(lang?.toLowerCase().startsWith("en"));
	const periodOptions = [
		{ id: "week", label: "7D" },
		{ id: "month", label: "30D" },
		{ id: "year", label: isEn ? "YEAR" : "AÑO" },
	] as const;
	const sportLabels = isEn ? SPORT_LABELS_EN : SPORT_LABELS_ES;
	const [period, setPeriod] = useState(initialPeriod || "year");
	const [data, setData] = useState<StravaStatsResponse | null>(null);
	const [loading, setLoading] = useState(true);
	const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

	useEffect(() => {
		setPeriod(initialPeriod || "year");
	}, [initialPeriod]);

	useEffect(() => {
		let cancelled = false;
		setLoading(true);
		const url = `${apiBaseUrl}/api/stats?period=${encodeURIComponent(period)}&sport=${encodeURIComponent(sport || "all")}`;
		fetch(url)
			.then((r) => {
				if (!r.ok) throw new Error(`HTTP ${r.status}`);
				return r.json() as Promise<StravaStatsResponse>;
			})
			.then((json) => {
				if (!cancelled) {
					setData(json);
					setHoveredIdx(null);
					setLoading(false);
				}
			})
			.catch(() => {
				if (!cancelled) setLoading(false);
			});
		return () => {
			cancelled = true;
		};
	}, [apiBaseUrl, period, sport]);

	const buckets = data?.buckets ?? [];
	const maxBucketKm = Math.max(1, ...buckets.map((b) => b.km));
	const hovered = hoveredIdx !== null ? buckets[hoveredIdx] : null;
	const displayKm = hovered ? hovered.km : (data?.totalKm ?? 0);

	const polylinePoints = data?.latest?.polyline?.length
		? data.latest.polyline.map(([x, y]) => `${x},${y}`).join(" ")
		: "";
	const startPt = data?.latest?.polyline?.[0];
	const endPt =
		data?.latest?.polyline?.[data.latest.polyline.length - 1];

	const periodText = isEn
		? period === "week"
			? "last 7 days"
			: period === "month"
				? "last 30 days"
				: "this year"
		: period === "week"
			? "últimos 7 días"
			: period === "month"
				? "últimos 30 días"
				: "este año";

	return (
		<article
			className={cn(
				"relative flex flex-1 flex-col overflow-hidden p-5 select-none transition-colors duration-200",
				embedded
					? "rounded-none"
					: "aspect-[4/5] max-w-[380px] rounded-[20px] border border-white/10",
				className,
			)}
			style={{
				...(embedded ? { width: "100%", height: "100%" } : {}),
				backgroundColor: "var(--mfe-surface, #141414)",
				color: "var(--mfe-fg, #ffffff)",
			}}
		>
			{/* Header: Strava mark + sport label + period selector */}
			<div className="flex items-center justify-between gap-2">
				<div className="flex min-w-0 items-center gap-2">
					<div
						className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg"
						style={{ backgroundColor: "rgba(252, 76, 2, 0.14)" }}
					>
						<svg
							viewBox="0 0 24 24"
							className="h-4 w-4 fill-[#FC4C02]"
							aria-hidden="true"
						>
							<path d="M15.387 17.944l-2.089-4.116h-3.065L15.387 24l5.15-10.172h-3.066m-7.008-5.599l2.836 5.598h4.172L10.463 0l-7 13.828h4.169" />
						</svg>
					</div>
					<div className="min-w-0">
						<span className="block truncate text-[13px] font-semibold tracking-tight">
							{sportLabels[sport] ?? "Strava"}
						</span>
						<span
							className="block truncate text-[10px]"
							style={{ color: "var(--mfe-fg-muted, rgba(255,255,255,0.5))" }}
						>
							{data?.source === "demo" ? (isEn ? "Preview" : "Vista previa") : periodText}
						</span>
					</div>
				</div>

				<div
					className="flex shrink-0 items-center gap-0.5 rounded-full p-0.5"
					style={{
						backgroundColor:
							"var(--mfe-surface-subtle, rgba(255,255,255,0.07))",
					}}
				>
					{periodOptions.map((p) => {
						const active = period === p.id;
						return (
							<button
								key={p.id}
								type="button"
								onClick={() => setPeriod(p.id)}
								className="cursor-pointer rounded-full px-2 py-0.5 text-[10px] font-medium transition-colors"
								style={
									active
										? {
												backgroundColor: "var(--mfe-btn-bg, #ffffff)",
												color: "var(--mfe-btn-fg, #000000)",
											}
										: {
												color: "var(--mfe-fg-muted, rgba(255,255,255,0.55))",
											}
								}
							>
								{p.label}
							</button>
						);
					})}
				</div>
			</div>

			{/* Hero km metric */}
			<div className="mt-4">
				<div className="flex items-baseline gap-1.5">
					<span className="text-[42px] leading-none font-semibold tracking-[-0.03em] tabular-nums">
						{loading ? "—" : formatKm(displayKm, isEn)}
					</span>
					<span
						className="text-base font-medium"
						style={{ color: "#FC4C02" }}
					>
						km
					</span>
				</div>
				<p
					className="mt-1 text-[12px] tabular-nums"
					style={{ color: "var(--mfe-fg-muted, rgba(255,255,255,0.5))" }}
				>
					{hovered ? (
						<>
							<strong style={{ color: "var(--mfe-fg, #ffffff)" }}>
								{hovered.count}
							</strong>{" "}
							{isEn
								? hovered.count === 1
									? "activity"
									: "activities"
								: hovered.count === 1
									? "actividad"
									: "actividades"}{" "}
							({hovered.label})
						</>
					) : (
						<>
							{data?.totalActivities ?? 0} {isEn ? "activities" : "actividades"} ·{" "}
							{(data?.totalElevationM ?? 0).toLocaleString(isEn ? "en-US" : "es-ES")} m{" "}
							{isEn ? "elev." : "desnivel"}
						</>
					)}
				</p>
			</div>

			{/* Clean Bar Chart */}
			<div
				className="my-auto flex h-[108px] items-end gap-1.5 pt-4 pb-1"
				onMouseLeave={() => setHoveredIdx(null)}
			>
				{loading ? (
					<div
						className="h-full w-full animate-pulse rounded-xl"
						style={{
							backgroundColor:
								"var(--mfe-surface-subtle, rgba(255,255,255,0.06))",
						}}
					/>
				) : (
					buckets.map((b, i) => {
						const pct = b.km > 0 ? Math.max(12, (b.km / maxBucketKm) * 100) : 6;
						const isHovered = hoveredIdx === i;
						return (
							<button
								key={`${b.label}-${i}`}
								type="button"
								onMouseEnter={() => setHoveredIdx(i)}
								onClick={() => setHoveredIdx(isHovered ? null : i)}
								className="group/bar flex h-full flex-1 cursor-pointer flex-col items-center justify-end gap-1.5 focus:outline-none"
								title={`${b.label}: ${b.km} km`}
							>
								<div className="flex w-full flex-1 items-end">
									<div
										className="w-full rounded-t-[5px] rounded-b-[2px] transition-all duration-200"
										style={{
											height: `${pct}%`,
											backgroundColor:
												b.km > 0
													? isHovered
														? "#FC4C02"
														: "rgba(252, 76, 2, 0.78)"
													: "var(--mfe-surface-subtle, rgba(255,255,255,0.08))",
										}}
									/>
								</div>
								<span
									className="text-[9px] font-medium tabular-nums"
									style={{
										color: isHovered
											? "var(--mfe-fg, #ffffff)"
											: "var(--mfe-fg-muted, rgba(255,255,255,0.45))",
									}}
								>
									{b.label}
								</span>
							</button>
						);
					})
				)}
			</div>

			{/* Latest activity card with GPS SVG polyline */}
			{data?.latest && (
				<div
					className="mt-2 flex items-center justify-between gap-3 rounded-[14px] px-3 py-2.5"
					style={{
						backgroundColor:
							"var(--mfe-surface-subtle, rgba(255,255,255,0.05))",
						border: "1px solid var(--mfe-border, rgba(255,255,255,0.08))",
					}}
				>
					<div className="min-w-0">
						<p className="truncate text-[12px] font-semibold">
							{data.latest.name}
						</p>
						<p
							className="mt-0.5 truncate text-[11px] tabular-nums"
							style={{ color: "var(--mfe-fg-muted, rgba(255,255,255,0.55))" }}
						>
							{formatKm(data.latest.km, isEn)} km
							{data.latest.pace ? ` · ${data.latest.pace}` : ""}
						</p>
					</div>

					{polylinePoints && (
						<svg
							viewBox="0 0 100 100"
							className="h-11 w-11 shrink-0 overflow-visible"
							aria-hidden="true"
						>
							<polyline
								points={polylinePoints}
								fill="none"
								stroke="#FC4C02"
								strokeWidth="5"
								strokeLinecap="round"
								strokeLinejoin="round"
							/>
							{startPt && (
								<circle cx={startPt[0]} cy={startPt[1]} r="5" fill="#22c55e" />
							)}
							{endPt && (
								<circle cx={endPt[0]} cy={endPt[1]} r="5" fill="#FC4C02" />
							)}
						</svg>
					)}
				</div>
			)}
		</article>
	);
}
