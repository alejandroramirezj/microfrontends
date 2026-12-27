import type { TripState } from "../types";

const AIRPORTS = ["GVA", "GNB", "LYS", "INN", "SZG", "BGY", "MXP", "ZRH", "TRN", "CMF"];

export function PlannerParamBar({
	tripState,
	lang,
	onChange,
}: {
	tripState: TripState;
	lang: "es" | "en";
	onChange: (next: TripState) => void;
}) {
	const isEn = lang === "en";
	return (
		<form
			className="grid grid-cols-2 gap-2 md:grid-cols-4"
			onSubmit={(e) => e.preventDefault()}
			aria-label={isEn ? "Active trip assumptions" : "Supuestos activos del viaje"}
		>
			<label className="flex min-w-0 flex-col gap-0.5 text-[10px] font-medium text-[var(--mfe-fg-muted,rgba(255,255,255,0.62))]">
				<span>{isEn ? "Arrival airport" : "Aeropuerto de llegada"}</span>
				<select
					name="arrivalAirport"
					value={tripState.arrivalAirport || ""}
					onChange={(e) =>
						onChange({ ...tripState, arrivalAirport: e.target.value || undefined })
					}
					className="h-8 rounded-lg border border-[var(--mfe-border,rgba(255,255,255,0.14))] bg-[var(--mfe-surface-subtle,rgba(255,255,255,0.06))] px-2 text-[12px] text-[var(--mfe-fg,#ffffff)]"
				>
					<option value="">{isEn ? "Choose…" : "Elegir…"}</option>
					{AIRPORTS.map((code) => (
						<option key={code} value={code}>
							{code}
						</option>
					))}
				</select>
			</label>
			<label className="flex min-w-0 flex-col gap-0.5 text-[10px] font-medium text-[var(--mfe-fg-muted,rgba(255,255,255,0.62))]">
				<span>{isEn ? "Dates" : "Fechas"}</span>
				<div className="flex gap-1">
					<input
						type="date"
						name="startDate"
						value={tripState.startDate || ""}
						onChange={(e) =>
							onChange({ ...tripState, startDate: e.target.value || undefined })
						}
						className="h-8 min-w-0 flex-1 rounded-lg border border-[var(--mfe-border,rgba(255,255,255,0.14))] bg-[var(--mfe-surface-subtle,rgba(255,255,255,0.06))] px-1.5 text-[11px] text-[var(--mfe-fg,#ffffff)]"
					/>
					<input
						type="date"
						name="endDate"
						value={tripState.endDate || ""}
						onChange={(e) =>
							onChange({ ...tripState, endDate: e.target.value || undefined })
						}
						className="h-8 min-w-0 flex-1 rounded-lg border border-[var(--mfe-border,rgba(255,255,255,0.14))] bg-[var(--mfe-surface-subtle,rgba(255,255,255,0.06))] px-1.5 text-[11px] text-[var(--mfe-fg,#ffffff)]"
					/>
				</div>
			</label>
			<label className="flex min-w-0 flex-col gap-0.5 text-[10px] font-medium text-[var(--mfe-fg-muted,rgba(255,255,255,0.62))]">
				<span>{isEn ? "Group size" : "Tamaño del grupo"}</span>
				<input
					type="number"
					name="groupSize"
					min={1}
					max={16}
					value={tripState.groupSize ?? ""}
					placeholder="5"
					onChange={(e) => {
						const n = Number.parseInt(e.target.value, 10);
						onChange({
							...tripState,
							groupSize: Number.isFinite(n) ? n : undefined,
						});
					}}
					className="h-8 rounded-lg border border-[var(--mfe-border,rgba(255,255,255,0.14))] bg-[var(--mfe-surface-subtle,rgba(255,255,255,0.06))] px-2 text-[12px] text-[var(--mfe-fg,#ffffff)]"
				/>
			</label>
			<label className="flex min-w-0 flex-col gap-0.5 text-[10px] font-medium text-[var(--mfe-fg-muted,rgba(255,255,255,0.62))]">
				<span>{isEn ? "Departure city (optional)" : "Ciudad de salida (opcional)"}</span>
				<input
					type="text"
					name="origin"
					value={tripState.origin || ""}
					placeholder={isEn ? "Optional" : "Opcional"}
					onChange={(e) =>
						onChange({
							...tripState,
							origin: e.target.value.trim() ? e.target.value : undefined,
						})
					}
					className="h-8 rounded-lg border border-[var(--mfe-border,rgba(255,255,255,0.14))] bg-[var(--mfe-surface-subtle,rgba(255,255,255,0.06))] px-2 text-[12px] text-[var(--mfe-fg,#ffffff)] placeholder:text-[var(--mfe-fg-muted,rgba(255,255,255,0.4))]"
				/>
			</label>
		</form>
	);
}
