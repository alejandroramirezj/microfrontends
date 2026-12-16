import { ExternalLink, Flame, Maximize2, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { cn } from "@/lib/utils";

interface ContributionDay {
	date: string;
	count: number;
	level: 0 | 1 | 2 | 3 | 4;
}

interface ContributionsResponse {
	username: string;
	source: string;
	total: number;
	activeDays: number;
	currentStreak: number;
	longestStreak: number;
	bestDay: ContributionDay | null;
	contributions: ContributionDay[];
}

export interface GitHubActivityWidgetProps {
	apiBaseUrl?: string;
	embedded?: boolean;
	className?: string;
	user?: string;
	theme?: string;
	lang?: string;
	weeks?: string;
}

const LEVEL_VARS: Record<number, string> = {
	0: "var(--mfe-gh-0, #1f242c)",
	1: "var(--mfe-gh-1, #0e4429)",
	2: "var(--mfe-gh-2, #006d32)",
	3: "var(--mfe-gh-3, #26a641)",
	4: "var(--mfe-gh-4, #39d353)",
};

function formatDateLabel(iso: string, isEs: boolean): string {
	const [, m, d] = iso.split("-");
	const monthsEs = [
		"ene",
		"feb",
		"mar",
		"abr",
		"may",
		"jun",
		"jul",
		"ago",
		"sep",
		"oct",
		"nov",
		"dic",
	];
	const monthsEn = [
		"Jan",
		"Feb",
		"Mar",
		"Apr",
		"May",
		"Jun",
		"Jul",
		"Aug",
		"Sep",
		"Oct",
		"Nov",
		"Dec",
	];
	const idx = Number.parseInt(m, 10) - 1;
	const dayNum = Number.parseInt(d, 10);
	return isEs
		? `${dayNum} ${monthsEs[idx] ?? m}`
		: `${monthsEn[idx] ?? m} ${dayNum}`;
}

export function GitHubActivityWidget({
	apiBaseUrl = "",
	embedded = false,
	className,
	user = "alejandroramirezj",
	theme = "dark",
	lang = "es",
	weeks: weeksProp,
}: GitHubActivityWidgetProps) {
	const isEs = lang !== "en";
	const palette = LEVEL_VARS;

	const [data, setData] = useState<ContributionsResponse | null>(null);
	const [loading, setLoading] = useState(true);
	const [hovered, setHovered] = useState<ContributionDay | null>(null);
	const [modalOpen, setModalOpen] = useState(false);
	const [containerWidth, setContainerWidth] = useState<number>(340);
	const cardRef = useRef<HTMLElement | null>(null);
	const dialogRef = useRef<HTMLDialogElement | null>(null);

	useEffect(() => {
		const el = cardRef.current;
		if (!el) return;
		const update = () => {
			const w = el.getBoundingClientRect().width;
			if (w > 0) setContainerWidth(w);
		};
		update();
		const observer = new ResizeObserver(update);
		observer.observe(el);
		return () => observer.disconnect();
	}, []);

	useEffect(() => {
		const dialog = dialogRef.current;
		if (!dialog) return;
		if (modalOpen && !dialog.open) dialog.showModal();
		else if (!modalOpen && dialog.open) dialog.close();
	}, [modalOpen]);

	useEffect(() => {
		let cancelled = false;
		setLoading(true);
		const cleanUser = (user || "alejandroramirezj").replace(
			/[^a-zA-Z0-9-]/g,
			"",
		);
		fetch(
			`${apiBaseUrl}/api/contributions?user=${encodeURIComponent(cleanUser)}`,
		)
			.then((r) => {
				if (!r.ok) throw new Error(`HTTP ${r.status}`);
				return r.json() as Promise<ContributionsResponse>;
			})
			.then((json) => {
				if (!cancelled) {
					setData(json);
					setHovered(null);
					setLoading(false);
				}
			})
			.catch(() => {
				if (!cancelled) setLoading(false);
			});
		return () => {
			cancelled = true;
		};
	}, [apiBaseUrl, user]);

	// Group into weeks (7 rows per column)
	const allWeeks = useMemo(() => {
		const days = data?.contributions ?? [];
		if (days.length === 0) return [];
		const cols: ContributionDay[][] = [];
		let current: ContributionDay[] = [];
		for (const day of days) {
			current.push(day);
			if (current.length === 7) {
				cols.push(current);
				current = [];
			}
		}
		if (current.length > 0) cols.push(current);
		return cols;
	}, [data]);

	// Fit cleanly without ugly horizontal scroll: adapt visible weeks to container width
	const visibleWeeksCount = useMemo(() => {
		if (weeksProp) {
			const parsed = Number.parseInt(weeksProp, 10);
			if (Number.isFinite(parsed) && parsed >= 8 && parsed <= 53) return parsed;
		}
		// ~14px per column (11px cell + 3px gap) + 40px horizontal padding
		const fit = Math.floor((containerWidth - 40) / 14);
		return Math.max(16, Math.min(53, fit));
	}, [containerWidth, weeksProp]);

	const visibleWeeks = useMemo(() => {
		if (allWeeks.length <= visibleWeeksCount) return allWeeks;
		return allWeeks.slice(allWeeks.length - visibleWeeksCount);
	}, [allWeeks, visibleWeeksCount]);

	const isClipped = allWeeks.length > visibleWeeks.length;
	const username = data?.username || user || "alejandroramirezj";

	return (
		<article
			ref={cardRef}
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
			{/* Header: GitHub icon + handle + expand full year */}
			<div className="flex items-center justify-between gap-2">
				<a
					href={`https://github.com/${username}`}
					target="_blank"
					rel="noopener noreferrer"
					className="inline-flex min-w-0 items-center gap-2 transition-opacity hover:opacity-80"
					style={{ color: "var(--mfe-fg, #ffffff)" }}
				>
					<svg
						className="h-5 w-5 shrink-0 fill-current"
						viewBox="0 0 24 24"
						aria-hidden="true"
					>
						<path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" />
					</svg>
					<span className="truncate font-mono text-[12px] font-medium">
						@{username}
					</span>
					<ExternalLink className="h-3 w-3 shrink-0 opacity-45" />
				</a>

				{isClipped && (
					<button
						type="button"
						onClick={() => setModalOpen(true)}
						aria-label={isEs ? "Ver año completo" : "View full year"}
						title={isEs ? "Ver 52 semanas" : "View 52 weeks"}
						className="inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full transition hover:opacity-85"
						style={{
							backgroundColor: "var(--mfe-surface-subtle, rgba(255,255,255,0.07))",
							color: "var(--mfe-fg-muted, rgba(255,255,255,0.65))",
						}}
					>
						<Maximize2 className="h-3.5 w-3.5" />
					</button>
				)}
			</div>

			{/* Hero Metric */}
			<div className="mt-4">
				<div className="flex items-baseline gap-2">
					<span className="text-[38px] leading-none font-semibold tracking-[-0.03em] tabular-nums">
						{loading
							? "—"
							: (data?.total ?? 0).toLocaleString(isEs ? "es-ES" : "en-US")}
					</span>
				</div>
				<p
					className="mt-1 text-[12px]"
					style={{ color: "var(--mfe-fg-muted, rgba(255,255,255,0.5))" }}
				>
					{hovered ? (
						<>
							<strong style={{ color: "var(--mfe-fg, #ffffff)" }}>
								{hovered.count}
							</strong>{" "}
							{isEs ? "contribuciones el" : "contributions on"}{" "}
							{formatDateLabel(hovered.date, isEs)}
						</>
					) : isEs ? (
						"contribuciones en el último año"
					) : (
						"contributions in the last year"
					)}
				</p>
			</div>

			{/* Contribution Grid — centered, zero horizontal overflow */}
			<div className="my-auto flex flex-col items-center justify-center py-4">
				{loading ? (
					<div
						className="h-[104px] w-full animate-pulse rounded-xl"
						style={{
							backgroundColor: "var(--mfe-surface-subtle, rgba(255,255,255,0.05))",
						}}
					/>
				) : (
					<div
						className="flex w-full justify-between gap-[3px]"
						onMouseLeave={() => setHovered(null)}
						role="img"
						aria-label={
							isEs
								? `Mapa de contribuciones de GitHub de ${username}`
								: `GitHub contributions graph for ${username}`
						}
					>
						{visibleWeeks.map((week, wIdx) => (
							<div
								key={week[0]?.date ?? wIdx}
								className="flex flex-1 flex-col gap-[3px]"
							>
								{week.map((day) => (
									<span
										key={day.date}
										onMouseEnter={() => setHovered(day)}
										onClick={() => setHovered(day)}
										title={`${day.date}: ${day.count}`}
										className="aspect-square w-full cursor-pointer rounded-[2.5px] transition-transform duration-100 hover:scale-125"
										style={{
											backgroundColor: palette[day.level] ?? palette[0],
										}}
									/>
								))}
							</div>
						))}
					</div>
				)}
			</div>

			{/* Footer: Compact stats + GitHub color legend */}
			<div
				className="mt-auto flex items-center justify-between gap-2 pt-3"
				style={{
					borderTop: "1px solid var(--mfe-border, rgba(255,255,255,0.08))",
				}}
			>
				<div className="flex items-center gap-3 text-[11px] tabular-nums">
					<span
						className="inline-flex items-center gap-1 font-medium"
						style={{ color: "var(--mfe-fg, #ffffff)" }}
						title={isEs ? "Racha actual" : "Current streak"}
					>
						<Flame className="h-3.5 w-3.5 text-emerald-500" />
						{data?.currentStreak ?? 0}d
					</span>
					<span style={{ color: "var(--mfe-fg-muted, rgba(255,255,255,0.45))" }}>
						{data?.activeDays ?? 0} {isEs ? "días activos" : "active days"}
					</span>
				</div>

				<div className="flex items-center gap-1">
					{[0, 1, 2, 3, 4].map((lvl) => (
						<span
							key={lvl}
							className="h-[9px] w-[9px] rounded-[2px]"
							style={{ backgroundColor: palette[lvl] }}
						/>
					))}
				</div>
			</div>

			{/* Full 52-week year dialog */}
			<dialog
				ref={dialogRef}
				onClose={() => setModalOpen(false)}
				onClick={(e) => {
					if (e.target === dialogRef.current) setModalOpen(false);
				}}
				className="m-auto w-[min(94vw,860px)] max-w-none overflow-hidden rounded-[22px] p-6 backdrop:bg-black/80 backdrop:backdrop-blur-md"
				style={{
					backgroundColor: "var(--mfe-surface, #141414)",
					color: "var(--mfe-fg, #ffffff)",
					border: "1px solid var(--mfe-border, rgba(255,255,255,0.12))",
				}}
			>
				{modalOpen && data && (
					<div className="space-y-4">
						<div className="flex items-center justify-between gap-3">
							<div>
								<h4 className="text-base font-semibold">
									{data.total.toLocaleString(isEs ? "es-ES" : "en-US")}{" "}
									{isEs
										? "contribuciones en los últimos 12 meses"
										: "contributions in the last 12 months"}
								</h4>
								<p
									className="text-xs"
									style={{ color: "var(--mfe-fg-muted, rgba(255,255,255,0.5))" }}
								>
									@{username} · {data.activeDays}{" "}
									{isEs ? "días activos" : "active days"} ·{" "}
									{isEs ? "Mejor racha" : "Longest streak"}:{" "}
									{data.longestStreak}d
								</p>
							</div>
							<button
								type="button"
								onClick={() => setModalOpen(false)}
								aria-label="Cerrar"
								className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full transition hover:opacity-85"
								style={{
									backgroundColor: "var(--mfe-surface-subtle, rgba(255,255,255,0.1))",
									color: "var(--mfe-fg, #ffffff)",
								}}
							>
								<X className="h-4 w-4" />
							</button>
						</div>

						<div className="overflow-x-auto pb-1">
							<div
								className="inline-flex min-w-max gap-[3px]"
								onMouseLeave={() => setHovered(null)}
							>
								{allWeeks.map((week, wIdx) => (
									<div
										key={week[0]?.date ?? wIdx}
										className="flex flex-col gap-[3px]"
									>
										{week.map((day) => (
											<span
												key={day.date}
												onMouseEnter={() => setHovered(day)}
												title={`${day.date}: ${day.count}`}
												className="h-[11px] w-[11px] rounded-[2px] transition-transform hover:scale-125"
												style={{
													backgroundColor: palette[day.level] ?? palette[0],
												}}
											/>
										))}
									</div>
								))}
							</div>
						</div>

						<div
							className="flex items-center justify-between text-xs"
							style={{ color: "var(--mfe-fg-muted, rgba(255,255,255,0.55))" }}
						>
							<span className="font-mono">
								{hovered
									? `${hovered.count} ${isEs ? "contribuciones el" : "contributions on"} ${hovered.date}`
									: data.bestDay
										? `${isEs ? "Día récord" : "Best day"}: ${data.bestDay.count} (${data.bestDay.date})`
										: ""}
							</span>
							<div className="flex items-center gap-1 text-[10px]">
								<span>{isEs ? "Menos" : "Less"}</span>
								{[0, 1, 2, 3, 4].map((lvl) => (
									<span
										key={lvl}
										className="h-[9px] w-[9px] rounded-[2px]"
										style={{ backgroundColor: palette[lvl] }}
									/>
								))}
								<span>{isEs ? "Más" : "More"}</span>
							</div>
						</div>
					</div>
				)}
			</dialog>
		</article>
	);
}
