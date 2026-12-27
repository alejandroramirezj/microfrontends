import {
	Car,
	Check,
	CloudSnow,
	Loader2,
	RotateCcw,
	Store,
	Ticket,
	X,
} from "lucide-react";
import { cn } from "../lib/utils";
import type { ApiProgressEvent, ApiProvider } from "../types";

const PROVIDERS: Array<{
	id: ApiProvider;
	icon: typeof Car;
	es: string;
	en: string;
}> = [
	{ id: "alps2alps_booking", icon: Car, es: "Booking", en: "Booking" },
	{ id: "alps2alps_rental", icon: Store, es: "Alquiler", en: "Rental" },
	{ id: "snow", icon: CloudSnow, es: "Nieve", en: "Snow" },
	{ id: "firecrawl_skipass", icon: Ticket, es: "Forfait", en: "Ski pass" },
];

function latestByProvider(
	events: ApiProgressEvent[],
): Partial<Record<ApiProvider, ApiProgressEvent>> {
	const map: Partial<Record<ApiProvider, ApiProgressEvent>> = {};
	for (const event of events) map[event.provider] = event;
	return map;
}

export function ApiActivityStrip({
	events,
	lang,
	onRetry,
	showRetry,
}: {
	events: ApiProgressEvent[];
	lang: "es" | "en";
	onRetry?: () => void;
	showRetry?: boolean;
}) {
	const isEn = lang === "en";
	const latest = latestByProvider(events);
	const hasError = events.some((e) => e.status === "error");

	return (
		<div className="rounded-xl border border-[var(--mfe-border,rgba(255,255,255,0.12))] bg-[var(--mfe-surface,#141414)]/90 px-3 py-2">
			<div className="mb-1.5 flex items-center justify-between gap-2">
				<p className="text-[11px] font-semibold text-[var(--mfe-fg,#ffffff)]">
					{isEn ? "Live API status" : "Estado de APIs en vivo"}
				</p>
				{(showRetry || hasError) && onRetry && (
					<button
						type="button"
						onClick={onRetry}
						className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-[#3185FA]/40 bg-[#3185FA]/10 px-2 py-0.5 text-[10.5px] font-semibold text-[#3185FA] hover:bg-[#3185FA] hover:text-white"
					>
						<RotateCcw className="h-3 w-3" />
						<span>{isEn ? "Retry" : "Reintentar"}</span>
					</button>
				)}
			</div>
			<div className="grid grid-cols-1 gap-1 sm:grid-cols-2">
				{PROVIDERS.map((provider) => {
					const event = latest[provider.id];
					const Icon = provider.icon;
					const status = event?.status;
					return (
						<div
							key={provider.id}
							className="flex min-w-0 items-center gap-1.5 text-[11px]"
						>
							<Icon className="h-3 w-3 shrink-0 text-[#3185FA]" />
							<span className="shrink-0 font-medium text-[var(--mfe-fg,#ffffff)]">
								{isEn ? provider.en : provider.es}
							</span>
							{status === "running" && (
								<Loader2 className="h-3 w-3 shrink-0 animate-spin text-[#3185FA]" />
							)}
							{(status === "done" || status === "cached") && (
								<Check className="h-3 w-3 shrink-0 text-emerald-400" />
							)}
							{status === "error" && (
								<X className="h-3 w-3 shrink-0 text-[#FF6B4A]" />
							)}
							<span
								className={cn(
									"min-w-0 truncate",
									status === "error"
										? "text-[#FF6B4A]"
										: "text-[var(--mfe-fg-muted,rgba(255,255,255,0.68))]",
								)}
							>
								{event?.message ||
									(isEn ? "Waiting…" : "En espera…")}
								{event?.latencyMs != null ? ` · ${event.latencyMs} ms` : ""}
							</span>
						</div>
					);
				})}
			</div>
		</div>
	);
}
