import { ArrowUpRight, Flame, GitCommitHorizontal } from "lucide-react";
import { useEffect, useRef } from "react";

const ROUTER_BASE_URL =
	"https://microfrontends-router.alejandroramirez.workers.dev";

export type LiveCard =
	| {
			kind: "strava";
			totalKm: number;
			totalActivities: number;
			periodLabel: string;
			sportLabel: string;
			latestName?: string;
			latestKm?: number;
			latestPace?: string;
			polyline: Array<[number, number]>;
			mfeName: "strava";
			mfeAttrs: Record<string, string>;
	  }
	| {
			kind: "analytics";
			label: string;
			domain: string;
			favicon?: string | null;
			totalVisits: number;
			totalViews: number;
			period: string;
			trendPct: number | null;
			points: number[];
			mfeName: "analytics";
			mfeAttrs: Record<string, string>;
	  }
	| {
			kind: "github";
			total: number;
			currentStreak: number;
			longestStreak: number;
			activeDays: number;
			mfeName: "github-activity";
			mfeAttrs: Record<string, string>;
	  }
	| {
			kind: "mfe-embed";
			title: string;
			subtitle: string;
			mfeName: string;
			mfeAttrs: Record<string, string>;
	  };

function formatKm(n: number): string {
	return new Intl.NumberFormat("es-ES", {
		maximumFractionDigits: 1,
	}).format(n);
}

function formatCompact(n: number): string {
	if (n >= 1000) return `${(n / 1000).toFixed(1).replace(".", ",")}K`;
	return String(n);
}

function EmbeddedMfeHost({
	name,
	attrs,
	lang,
	maxWidth,
}: {
	name: string;
	attrs: Record<string, string>;
	lang: "es" | "en";
	maxWidth: string;
}) {
	const hostRef = useRef<HTMLDivElement | null>(null);
	const attrsKey = JSON.stringify({ attrs, lang });

	useEffect(() => {
		const container = hostRef.current;
		if (!container) return;

		// Ensure <mfe-widget> custom element is registered when running standalone
		if (
			typeof customElements !== "undefined" &&
			!customElements.get("mfe-widget") &&
			!document.querySelector('script[data-mfe-embed-loader="1"]')
		) {
			const script = document.createElement("script");
			script.type = "module";
			script.src = `${ROUTER_BASE_URL}/embed.js`;
			script.dataset.mfeEmbedLoader = "1";
			document.head.appendChild(script);
		}

		container.innerHTML = "";
		const el = document.createElement("mfe-widget");
		el.setAttribute("name", name);
		el.setAttribute("base-url", ROUTER_BASE_URL);
		el.setAttribute("lang", lang);
		for (const [k, v] of Object.entries(attrs)) {
			if (v) el.setAttribute(k, v);
		}
		el.style.width = "100%";
		el.style.display = "block";
		el.style.setProperty("--mfe-radius", "16px");
		el.style.setProperty(
			"--mfe-aspect",
			name === "clevergy-carnets" ? "5 / 4" : "1 / 1",
		);
		container.appendChild(el);

		return () => {
			container.innerHTML = "";
		};
	}, [name, attrsKey]);

	return (
		<div
			ref={hostRef}
			style={{ maxWidth }}
			className="w-full overflow-hidden rounded-[16px] border border-[var(--mfe-border,rgba(255,255,255,0.1))]"
		/>
	);
}

export function LiveCardView({
	card,
	lang = "es",
	size = "sm",
	embedWidth,
}: {
	card: LiveCard;
	lang?: "es" | "en";
	size?: "sm" | "md" | "lg";
	embedWidth?: string;
}) {
	const isEn = lang === "en";
	const resolvedEmbedWidth =
		embedWidth || (size === "lg" ? "310px" : size === "md" ? "265px" : "240px");
	const cardMaxW =
		size === "lg" ? "max-w-[440px]" : size === "md" ? "max-w-[380px]" : "max-w-[340px]";
	if (card.kind === "strava") {
		const pts =
			card.polyline.length >= 2
				? card.polyline.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ")
				: "12,72 28,48 45,56 62,24 84,38 74,70 42,78 12,72";

		return (
			<a
				href={`${ROUTER_BASE_URL}/strava`}
				target="_blank"
				rel="noreferrer"
				className={`group/live flex w-full ${cardMaxW} items-center justify-between gap-3 overflow-hidden rounded-2xl border border-[var(--mfe-border,rgba(255,255,255,0.1))] bg-[var(--mfe-surface-subtle,rgba(255,255,255,0.05))] p-3.5 transition-colors hover:border-[#FC4C02]/50`}
			>
				<div className="min-w-0 flex-1 space-y-1">
					<div className="flex items-center gap-1.5">
						<span className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#FC4C02]">
							{card.sportLabel}
						</span>
						<ArrowUpRight className="h-3 w-3 text-[var(--mfe-fg-muted,rgba(255,255,255,0.45))] opacity-0 transition-opacity group-hover/live:opacity-100" />
					</div>
					<div className="text-[22px] font-semibold leading-none tracking-tight text-[var(--mfe-fg,#ffffff)]">
						{formatKm(card.totalKm)} km
					</div>
					<p className="truncate text-[11px] text-[var(--mfe-fg-muted,rgba(255,255,255,0.55))]">
						{card.totalActivities} {isEn ? "activities" : "actividades"} · {card.periodLabel}
					</p>
				</div>

				<div className="relative h-14 w-20 shrink-0 overflow-hidden rounded-xl border border-[var(--mfe-border,rgba(255,255,255,0.08))] bg-[var(--mfe-surface,#141414)]/60 p-1.5">
					<svg
						viewBox="0 0 100 100"
						className="h-full w-full"
						aria-hidden="true"
					>
						<polyline
							points={pts}
							fill="none"
							stroke="#FC4C02"
							strokeWidth="4.5"
							strokeLinecap="round"
							strokeLinejoin="round"
						/>
					</svg>
				</div>
			</a>
		);
	}

	if (card.kind === "analytics") {
		const pts = card.points.length >= 2 ? card.points : [4, 7, 5, 9, 12, 10, 14];
		const max = Math.max(...pts, 1);
		const path = pts
			.map((v, i) => {
				const x = (i / Math.max(1, pts.length - 1)) * 100;
				const y = 34 - (v / max) * 28;
				return `${i === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`;
			})
			.join(" ");

		return (
			<a
				href={`${ROUTER_BASE_URL}/analytics`}
				target="_blank"
				rel="noreferrer"
				className={`group/live flex w-full ${cardMaxW} items-center justify-between gap-3 overflow-hidden rounded-2xl border border-[var(--mfe-border,rgba(255,255,255,0.1))] bg-[var(--mfe-surface-subtle,rgba(255,255,255,0.05))] p-3.5 transition-colors hover:border-[#ff7849]/50`}
			>
				<div className="min-w-0 flex-1 space-y-1">
					<div className="flex items-center gap-1.5">
						{card.favicon && (
							<img
								src={card.favicon}
								alt=""
								className="h-3.5 w-3.5 rounded-sm"
							/>
						)}
						<span className="truncate text-[11px] font-medium text-[var(--mfe-fg-muted,rgba(255,255,255,0.6))]">
							{card.domain}
						</span>
					</div>
					<div className="flex items-baseline gap-2">
						<span className="text-[22px] font-semibold leading-none tracking-tight text-[var(--mfe-fg,#ffffff)]">
							{formatCompact(card.totalVisits)}
						</span>
						<span className="text-[11px] text-[var(--mfe-fg-muted,rgba(255,255,255,0.55))]">
							{isEn ? "visitors" : "visitantes"} · {card.period}
						</span>
					</div>
				</div>

				<div className="h-10 w-20 shrink-0">
					<svg
						viewBox="0 0 100 38"
						className="h-full w-full overflow-visible"
						aria-hidden="true"
					>
						<path
							d={path}
							fill="none"
							stroke="#ff7849"
							strokeWidth="2.5"
							strokeLinecap="round"
							strokeLinejoin="round"
						/>
					</svg>
				</div>
			</a>
		);
	}

	if (card.kind === "github") {
		return (
			<a
				href={`${ROUTER_BASE_URL}/github-activity`}
				target="_blank"
				rel="noreferrer"
				className={`group/live flex w-full ${cardMaxW} items-center justify-between gap-3 rounded-2xl border border-[var(--mfe-border,rgba(255,255,255,0.1))] bg-[var(--mfe-surface-subtle,rgba(255,255,255,0.05))] p-3.5 transition-colors hover:border-emerald-500/50`}
			>
				<div className="space-y-1">
					<div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.08em] text-emerald-500">
						<GitCommitHorizontal className="h-3.5 w-3.5" />
						<span>{isEn ? "GitHub · 1 year" : "GitHub · 1 año"}</span>
					</div>
					<div className="text-[22px] font-semibold leading-none tracking-tight text-[var(--mfe-fg,#ffffff)]">
						{formatKm(card.total)}
					</div>
					<p className="text-[11px] text-[var(--mfe-fg-muted,rgba(255,255,255,0.55))]">
						{card.activeDays} {isEn ? "active days" : "días activos"} ·{" "}
						{isEn ? "best streak" : "racha máx."} {card.longestStreak}d
					</p>
				</div>
				<div className="flex items-center gap-1 rounded-xl bg-emerald-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-500">
					<Flame className="h-3.5 w-3.5" />
					<span>{card.currentStreak}d</span>
				</div>
			</a>
		);
	}

	// Interactive real <mfe-widget> embedded right inside the answer!
	return (
		<div className="space-y-1.5">
			<EmbeddedMfeHost
				name={card.mfeName}
				attrs={card.mfeAttrs}
				lang={lang}
				maxWidth={resolvedEmbedWidth}
			/>
		</div>
	);
}
