import { Car, CloudSnow, Loader2, Store, Ticket } from "lucide-react";
import { useState } from "react";
import { cn } from "../lib/utils";
import type { ApiProgressEvent, ApiProvider } from "../types";

const PROVIDERS: Array<{
	id: ApiProvider;
	icon: typeof Car;
	es: string;
	en: string;
}> = [
	{ id: "alps2alps_booking", icon: Car, es: "Alps2Alps", en: "Alps2Alps" },
	{ id: "alps2alps_rental", icon: Store, es: "Alquiler", en: "Rental" },
	{ id: "snow", icon: CloudSnow, es: "Nieve", en: "Snow" },
	{ id: "firecrawl_skipass", icon: Ticket, es: "Forfaits", en: "Passes" },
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
	loading,
}: {
	events: ApiProgressEvent[];
	lang: "es" | "en";
	loading?: boolean;
}) {
	const isEn = lang === "en";
	const [open, setOpen] = useState(false);
	const latest = latestByProvider(events);
	const latestRunning = Object.values(latest).find(
		(event) => event?.status === "running",
	);
	const running = Boolean(loading);
	const latestMessage =
		latestRunning?.message ||
		(isEn
			? "Checking Alps2Alps transfers & ski rental…"
			: "Consultando transfers Alps2Alps y alquiler de esquís…");

	if (running) {
		return (
			<p className="flex items-center gap-1.5 text-[12px] text-[var(--mfe-fg-muted,rgba(255,255,255,0.62))]">
				<Loader2 className="h-3 w-3 animate-spin" />
				<Car className="h-3 w-3" />
				<Store className="h-3 w-3" />
				<span className="truncate">{latestMessage}</span>
			</p>
		);
	}

	if (events.length === 0) return null;

	return (
		<div className="text-[11.5px] text-[var(--mfe-fg-muted,rgba(255,255,255,0.62))]">
			<button
				type="button"
				onClick={() => setOpen((value) => !value)}
				className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-[var(--mfe-border,rgba(255,255,255,0.12))] bg-[var(--mfe-surface-subtle,rgba(255,255,255,0.05))] px-2.5 py-1"
			>
				<span>
					{isEn
						? "Live data: Alps2Alps · Snow · Passes"
						: "Datos en vivo: Alps2Alps · Nieve · Forfaits"}
				</span>
				<span aria-hidden="true">{open ? "▴" : "▾"}</span>
			</button>
			{open && (
				<ul className="mt-1.5 space-y-1">
					{PROVIDERS.map((provider) => {
						const event = latest[provider.id];
						const Icon = provider.icon;
						return (
							<li key={provider.id} className="flex min-w-0 items-center gap-1.5">
								<Icon className="h-3 w-3 shrink-0" />
								<span className="shrink-0 font-medium text-[var(--mfe-fg,#ffffff)]">
									{isEn ? provider.en : provider.es}
								</span>
								<span
									className={cn(
										"min-w-0 truncate",
										event?.status === "error" && "text-[#FF6B4A]",
									)}
								>
									{event?.message || (isEn ? "No update" : "Sin actualización")}
									{event?.latencyMs != null ? ` · ${event.latencyMs} ms` : ""}
								</span>
							</li>
						);
					})}
				</ul>
			)}
		</div>
	);
}
