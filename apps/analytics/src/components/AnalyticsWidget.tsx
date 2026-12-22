import { useEffect, useMemo, useRef, useState } from "react";
import { cn } from "@/lib/utils";

interface DailyPoint {
	date: string;
	views: number;
	visits: number;
}

interface AnalyticsResponse {
	source: "cloudflare-live" | "cloudflare-snapshot";
	site: {
		id: string;
		label: string;
		domain: string;
		favicon: string | null;
		favicons: Array<{ id: string; domain: string; favicon: string }>;
		accent: string;
	};
	availableSites: Array<{ id: string; label: string; domain: string }>;
	period: string;
	days: number;
	totalViews: number;
	totalVisits: number;
	avgDailyViews: number;
	peak: DailyPoint;
	trendPct: number | null;
	series: DailyPoint[];
}

export interface AnalyticsWidgetProps {
	apiBaseUrl?: string;
	embedded?: boolean;
	className?: string;
	site?: string;
	period?: string;
	metric?: string;
	theme?: string;
	showSites?: boolean;
	lang?: string;
}

/** Smart compact number formatter: 1300 -> "1,3K" / "1.3K" */
export function formatSmartViews(value: number, isEn = false): string {
	const sep = isEn ? "." : ",";
	const abs = Math.abs(value);
	if (abs >= 1_000_000) {
		const m = value / 1_000_000;
		const formatted = m >= 10 ? Math.round(m).toString() : m.toFixed(1).replace(/\.0$/, "").replace(".", sep);
		return `${formatted}M`;
	}
	if (abs >= 1_000) {
		const k = value / 1_000;
		const formatted = k >= 100 ? Math.round(k).toString() : k.toFixed(1).replace(/\.0$/, "").replace(".", sep);
		return `${formatted}K`;
	}
	return value.toLocaleString(isEn ? "en-US" : "es-ES");
}

function formatShortDate(iso: string, isEn = false): string {
	const [, m, d] = iso.split("-");
	const months = isEn
		? ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
		: ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
	const idx = Number.parseInt(m, 10) - 1;
	return isEn
		? `${months[idx] ?? m} ${Number.parseInt(d, 10)}`
		: `${Number.parseInt(d, 10)} ${months[idx] ?? m}`;
}

/** Smooth monotone cubic Bezier SVG path through data points (DataFast style) */
function buildSmoothPath(points: Array<{ x: number; y: number }>): string {
	if (points.length === 0) return "";
	if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;

	let d = `M ${points[0].x.toFixed(2)} ${points[0].y.toFixed(2)}`;
	for (let i = 0; i < points.length - 1; i++) {
		const p0 = points[Math.max(0, i - 1)];
		const p1 = points[i];
		const p2 = points[i + 1];
		const p3 = points[Math.min(points.length - 1, i + 2)];

		const cp1x = p1.x + (p2.x - p0.x) / 6;
		const cp1y = p1.y + (p2.y - p0.y) / 6;
		const cp2x = p2.x - (p3.x - p1.x) / 6;
		const cp2y = p2.y - (p3.y - p1.y) / 6;

		d += ` C ${cp1x.toFixed(2)} ${cp1y.toFixed(2)}, ${cp2x.toFixed(2)} ${cp2y.toFixed(2)}, ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`;
	}
	return d;
}

const PERIOD_OPTIONS = [
	{ id: "7d", label: "7D" },
	{ id: "30d", label: "30D" },
	{ id: "90d", label: "90D" },
];

export function AnalyticsWidget({
	apiBaseUrl = "",
	embedded = false,
	className,
	site: initialSite = "recetaspati",
	period: initialPeriod = "30d",
	metric = "visitors",
	showSites = false,
	lang,
}: AnalyticsWidgetProps) {
	const isEn = Boolean(lang?.toLowerCase().startsWith("en"));
	const isPageviews = metric === "pageviews" || metric === "views";
	const [activeSite, setActiveSite] = useState(initialSite || "recetaspati");
	const [activePeriod, setActivePeriod] = useState(initialPeriod || "30d");
	const [data, setData] = useState<AnalyticsResponse | null>(null);
	const [loading, setLoading] = useState(true);
	const [hoverIdx, setHoverIdx] = useState<number | null>(null);
	const svgRef = useRef<SVGSVGElement | null>(null);

	useEffect(() => {
		setActiveSite(initialSite || "recetaspati");
	}, [initialSite]);

	useEffect(() => {
		setActivePeriod(initialPeriod || "30d");
	}, [initialPeriod]);

	useEffect(() => {
		let cancelled = false;
		setLoading(true);
		const url = `${apiBaseUrl}/api/views?site=${encodeURIComponent(activeSite)}&period=${encodeURIComponent(activePeriod)}`;
		fetch(url)
			.then((r) => {
				if (!r.ok) throw new Error(`HTTP ${r.status}`);
				return r.json() as Promise<AnalyticsResponse>;
			})
			.then((json) => {
				if (!cancelled) {
					setData(json);
					setHoverIdx(null);
					setLoading(false);
				}
			})
			.catch(() => {
				if (!cancelled) setLoading(false);
			});
		return () => {
			cancelled = true;
		};
	}, [apiBaseUrl, activeSite, activePeriod]);

	const accent = data?.site.accent ?? "#ff7849";

	// Chart geometry in clean 320×150 SVG viewBox
	const W = 320;
	const H = 152;
	const PAD_X = 6;
	const PAD_TOP = 16;
	const PAD_BOTTOM = 10;

	const chart = useMemo(() => {
		const series = data?.series ?? [];
		if (series.length === 0) {
			return { points: [], linePath: "", areaPath: "", maxVal: 0 };
		}
		const getVal = (p: DailyPoint) => (isPageviews ? p.views : p.visits);
		const maxVal = Math.max(10, ...series.map(getVal));
		const innerW = W - PAD_X * 2;
		const innerH = H - PAD_TOP - PAD_BOTTOM;

		const points = series.map((p, i) => {
			const x =
				series.length === 1
					? W / 2
					: PAD_X + (i / (series.length - 1)) * innerW;
			const y = PAD_TOP + innerH - (getVal(p) / maxVal) * innerH;
			return { x, y, ...p };
		});

		const linePath = buildSmoothPath(points);
		const first = points[0];
		const last = points[points.length - 1];
		const areaPath = `${linePath} L ${last.x.toFixed(2)} ${H} L ${first.x.toFixed(2)} ${H} Z`;

		return { points, linePath, areaPath, maxVal };
	}, [data, isPageviews]);

	function handlePointer(clientX: number) {
		const svg = svgRef.current;
		if (!svg || chart.points.length === 0) return;
		const rect = svg.getBoundingClientRect();
		const relX = ((clientX - rect.left) / rect.width) * W;
		let closest = 0;
		let minDist = Number.POSITIVE_INFINITY;
		for (let i = 0; i < chart.points.length; i++) {
			const dist = Math.abs(chart.points[i].x - relX);
			if (dist < minDist) {
				minDist = dist;
				closest = i;
			}
		}
		setHoverIdx(closest);
	}

	const hoveredPoint =
		hoverIdx !== null && chart.points[hoverIdx] ? chart.points[hoverIdx] : null;
	const displayPrimary = hoveredPoint
		? isPageviews
			? hoveredPoint.views
			: hoveredPoint.visits
		: isPageviews
			? (data?.totalViews ?? 0)
			: (data?.totalVisits ?? 0);
	const metricNoun = isPageviews
		? isEn
			? "pageviews"
			: "páginas vistas"
		: isEn
			? "visitors"
			: "visitantes";

	const gradId = `df-area-${(data?.site.id ?? "s").replace(/[^a-z0-9]/gi, "")}`;

	return (
		<article
			className={cn(
				"relative flex flex-1 flex-col overflow-hidden select-none transition-colors duration-200",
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
			{/* Header: Favicon + Site identity + Period pills */}
			<div className="flex items-center justify-between gap-2 px-5 pt-5">
				<div className="flex min-w-0 items-center gap-2.5">
					{data?.site.favicons && data.site.favicons.length > 1 ? (
						<div className="flex -space-x-1.5">
							{data.site.favicons.map((f) => (
								<img
									key={f.id}
									src={f.favicon}
									alt={f.domain}
									className="h-6 w-6 rounded-full object-cover"
									style={{
										backgroundColor: "var(--mfe-surface-subtle, rgba(255,255,255,0.08))",
										boxShadow: "0 0 0 2px var(--mfe-surface, #141414)",
									}}
								/>
							))}
						</div>
					) : (
						<div
							className="flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded-lg"
							style={{
								backgroundColor: "var(--mfe-surface-subtle, rgba(255,255,255,0.06))",
								border: "1px solid var(--mfe-border, rgba(255,255,255,0.1))",
							}}
						>
							{data?.site.favicon ? (
								<img
									src={data.site.favicon}
									alt={data.site.domain}
									className="h-4 w-4 rounded-xs object-contain"
								/>
							) : (
								<span
									className="h-2.5 w-2.5 rounded-full"
									style={{ backgroundColor: accent }}
								/>
							)}
						</div>
					)}
					<div className="min-w-0">
						<div className="flex items-center gap-1.5">
							<span className="truncate text-[13px] font-semibold tracking-tight">
								{data?.site.id === "all" && isEn
									? "All websites"
									: (data?.site.label ?? (isEn ? "Loading..." : "Cargando..."))}
							</span>
							<span
								className="h-1.5 w-1.5 shrink-0 rounded-full"
								style={{ backgroundColor: "#22c55e" }}
								title={
									data?.source === "cloudflare-live"
										? isEn
											? "Cloudflare Web Analytics live"
											: "Cloudflare Web Analytics en vivo"
										: "Cloudflare Web Analytics"
								}
							/>
						</div>
						<p
							className="truncate text-[11px]"
							style={{ color: "var(--mfe-fg-muted, rgba(255,255,255,0.45))" }}
						>
							{data?.site.domain ?? "Cloudflare"}
						</p>
					</div>
				</div>

				{/* Period pills */}
				<div
					className="flex shrink-0 items-center gap-0.5 rounded-full p-0.5"
					style={{
						backgroundColor: "var(--mfe-surface-subtle, rgba(255,255,255,0.06))",
					}}
				>
					{PERIOD_OPTIONS.map((p) => {
						const active = activePeriod === p.id;
						return (
							<button
								key={p.id}
								type="button"
								onClick={() => setActivePeriod(p.id)}
								className="cursor-pointer rounded-full px-2 py-0.5 text-[10px] font-medium transition-colors"
								style={
									active
										? {
												backgroundColor: "var(--mfe-btn-bg, #ffffff)",
												color: "var(--mfe-btn-fg, #000000)",
											}
										: { color: "var(--mfe-fg-muted, rgba(255,255,255,0.55))" }
								}
							>
								{p.label}
							</button>
						);
					})}
				</div>
			</div>

			{/* Hero Metric Block (DataFast style: unique visitors by default) */}
			<div className="px-5 pt-5 pb-2">
				<div className="flex items-baseline gap-2.5">
					<span
						className="text-[42px] leading-none font-semibold tracking-[-0.03em] tabular-nums"
						title={displayPrimary.toLocaleString(isEn ? "en-US" : "es-ES")}
					>
						{loading ? "—" : formatSmartViews(displayPrimary, isEn)}
					</span>
					{!loading && !hoveredPoint && data?.trendPct !== null && data?.trendPct !== undefined && (
						<span
							className="inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium tabular-nums"
							style={{
								backgroundColor:
									data.trendPct >= 0
										? "rgba(34,197,94,0.14)"
										: "rgba(239,68,68,0.14)",
								color: data.trendPct >= 0 ? "#16a34a" : "#ef4444",
							}}
						>
							{data.trendPct >= 0 ? `+${data.trendPct}%` : `${data.trendPct}%`}
						</span>
					)}
				</div>

				<div
					className="mt-1.5 flex items-center gap-2 text-[12px]"
					style={{ color: "var(--mfe-fg-muted, rgba(255,255,255,0.5))" }}
				>
					<span>
						{hoveredPoint
							? `${metricNoun} ${isEn ? "on" : "el"} ${formatShortDate(hoveredPoint.date, isEn)}`
							: `${metricNoun} · ${isEn ? `last ${data?.days ?? 30} days` : `últimos ${data?.days ?? 30} días`}`}
					</span>
				</div>
			</div>

			{/* Smooth Interactive Curve (DataFast inspired) */}
			<div className="relative mt-auto flex flex-1 flex-col justify-end">
				<svg
					ref={svgRef}
					viewBox={`0 0 ${W} ${H}`}
					preserveAspectRatio="none"
					onMouseMove={(e) => handlePointer(e.clientX)}
					onMouseLeave={() => setHoverIdx(null)}
					onTouchMove={(e) => {
						if (e.touches[0]) handlePointer(e.touches[0].clientX);
					}}
					onTouchEnd={() => setHoverIdx(null)}
					className="h-full max-h-[185px] w-full cursor-crosshair overflow-visible"
					role="img"
					aria-label={`${isEn ? "Traffic chart for" : "Gráfica de visitas de"} ${data?.site.label ?? ""}`}
				>
					<defs>
						<linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
							<stop offset="0%" stopColor={accent} stopOpacity="0.34" />
							<stop offset="85%" stopColor={accent} stopOpacity="0.03" />
							<stop offset="100%" stopColor={accent} stopOpacity="0" />
						</linearGradient>
					</defs>

					{/* Subtle horizontal guide lines */}
					{[0.25, 0.55, 0.85].map((ratio) => (
						<line
							key={ratio}
							x1={PAD_X}
							x2={W - PAD_X}
							y1={PAD_TOP + (H - PAD_TOP - PAD_BOTTOM) * ratio}
							y2={PAD_TOP + (H - PAD_TOP - PAD_BOTTOM) * ratio}
							stroke="var(--mfe-border, rgba(255,255,255,0.06))"
							strokeDasharray="3 4"
							strokeWidth="1"
						/>
					))}

					{chart.areaPath && (
						<path d={chart.areaPath} fill={`url(#${gradId})`} />
					)}
					{chart.linePath && (
						<path
							d={chart.linePath}
							fill="none"
							stroke={accent}
							strokeWidth="2.4"
							strokeLinecap="round"
							strokeLinejoin="round"
						/>
					)}

					{/* Interactive hover vertical cursor + glowing dot */}
					{hoveredPoint && (
						<g>
							<line
								x1={hoveredPoint.x}
								x2={hoveredPoint.x}
								y1={PAD_TOP - 4}
								y2={H}
								stroke="var(--mfe-fg-muted, rgba(255,255,255,0.22))"
								strokeWidth="1"
								strokeDasharray="2 3"
							/>
							<circle
								cx={hoveredPoint.x}
								cy={hoveredPoint.y}
								r="7"
								fill={accent}
								fillOpacity="0.22"
							/>
							<circle
								cx={hoveredPoint.x}
								cy={hoveredPoint.y}
								r="3.8"
								fill={accent}
								stroke="var(--mfe-surface, #141414)"
								strokeWidth="2"
							/>
						</g>
					)}
				</svg>

				{/* Optional site switcher footer (hidden by default; enable with show-sites="true") */}
				{showSites && (
					<div
						className="flex items-center justify-between gap-2 px-4 py-3"
						style={{
							borderTop: "1px solid var(--mfe-border, rgba(255,255,255,0.06))",
						}}
					>
						<div className="flex items-center gap-1 overflow-x-auto">
							{(data?.availableSites ?? []).map((s) => {
								const active = activeSite === s.id;
								return (
									<button
										key={s.id}
										type="button"
										onClick={() => setActiveSite(s.id)}
										className="shrink-0 cursor-pointer rounded-full px-2 py-0.5 text-[10px] font-medium transition-colors"
										style={
											active
												? {
														backgroundColor: "var(--mfe-btn-bg, #ffffff)",
														color: "var(--mfe-btn-fg, #000000)",
													}
												: {
														color: "var(--mfe-fg-muted, rgba(255,255,255,0.45))",
													}
										}
									>
										{s.id === "all" && isEn ? "All" : s.label}
									</button>
								);
							})}
						</div>
					</div>
				)}
			</div>
		</article>
	);
}
