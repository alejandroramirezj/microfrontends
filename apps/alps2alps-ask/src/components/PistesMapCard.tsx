import { Minus, Plus, RotateCcw } from "lucide-react";
import { LngLatBounds, Map, Marker } from "maplibre-gl";
import { useCallback, useEffect, useRef, useState } from "react";
import {
	OPENFREEMAP_STYLE,
	OPENSNOWMAP_ATTRIBUTION,
	OPENSNOWMAP_TILES,
	addAlpineTerrain,
	ensureMaplibreCss,
	ensureMaplibreWorker,
	makePin,
	observeMapResize,
} from "../lib/mapRuntime";
import type { TripOptionCard } from "../types";

function fitLabel(score: number, lang: "es" | "en"): string {
	if (score >= 3) return lang === "en" ? "Strong" : "Alto";
	if (score >= 2) return lang === "en" ? "Good" : "Bueno";
	return lang === "en" ? "Limited" : "Limitado";
}

function fitTone(score: number): string {
	if (score >= 3) return "text-[#0F766E] bg-[#F0FDFA] border-[#CCFBF1]";
	if (score >= 2) return "text-[#1D4ED8] bg-[#EFF6FF] border-[#DBEAFE]";
	return "text-[#B45309] bg-[#FFFBEB] border-[#FEF3C7]";
}

function transferFit(minutes: number): 1 | 2 | 3 {
	if (minutes <= 90) return 3;
	if (minutes <= 150) return 2;
	return 1;
}

export interface PistesMapCardProps {
	trip: TripOptionCard;
	lang: "es" | "en";
	title: string;
	kmLabel: string;
	liftsLabel: string;
	green: string;
	blue: string;
	red: string;
	black: string;
	beginners: string;
	apres: string;
	transferFitLabel: string;
	zoomInLabel: string;
	zoomOutLabel: string;
	recenterLabel: string;
}

export function PistesMapCard({
	trip,
	lang,
	title,
	kmLabel,
	liftsLabel,
	green,
	blue,
	red,
	black,
	beginners,
	apres,
	transferFitLabel,
	zoomInLabel,
	zoomOutLabel,
	recenterLabel,
}: PistesMapCardProps) {
	const containerRef = useRef<HTMLDivElement | null>(null);
	const mapRef = useRef<Map | null>(null);
	const markerRef = useRef<Marker | null>(null);
	const [ready, setReady] = useState(false);

	const fitResortArea = useCallback((lat: number, lon: number) => {
		const map = mapRef.current;
		if (!map) return;
		const span = 0.034;
		map.fitBounds(
			new LngLatBounds([lon - span, lat - span], [lon + span, lat + span]),
			{
				padding: 18,
				pitch: 48,
				bearing: -16,
				duration: 950,
				maxZoom: 12.2,
			},
		);
		map.resize();
	}, []);

	useEffect(() => {
		const node = containerRef.current;
		if (!node) return;
		let cancelled = false;
		let stopResize: (() => void) | undefined;
		ensureMaplibreCss(node);
		(async () => {
			await ensureMaplibreWorker();
			if (cancelled || !containerRef.current) return;
			const map = new Map({
				container: containerRef.current,
				style: OPENFREEMAP_STYLE,
				center: [trip.lon ?? 6.87, trip.lat ?? 45.92],
				zoom: 12.1,
				pitch: 47,
				bearing: -16,
				attributionControl: false,
				canvasContextAttributes: { preserveDrawingBuffer: true },
			});
			mapRef.current = map;
			stopResize = observeMapResize(map, containerRef.current);
			map.on("load", () => {
				if (cancelled) return;
				addAlpineTerrain(map, 1.45);
				map.addSource("opensnow-pistes", {
					type: "raster",
					tiles: [OPENSNOWMAP_TILES],
					tileSize: 256,
					maxzoom: 18,
					attribution: OPENSNOWMAP_ATTRIBUTION,
				});
				map.addLayer({
					id: "opensnow-pistes",
					type: "raster",
					source: "opensnow-pistes",
					paint: { "raster-opacity": 1 },
				});
				setReady(true);
				map.resize();
			});
		})();
		return () => {
			cancelled = true;
			stopResize?.();
			markerRef.current?.remove();
			markerRef.current = null;
			mapRef.current?.remove();
			mapRef.current = null;
			setReady(false);
		};
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, []);

	useEffect(() => {
		const map = mapRef.current;
		if (!map || !ready) return;
		const lat = trip.lat ?? 45.92;
		const lon = trip.lon ?? 6.87;
		markerRef.current?.remove();
		markerRef.current = new Marker({
			element: makePin(trip.resortName, "resort"),
			anchor: "bottom",
		})
			.setLngLat([lon, lat])
			.addTo(map);
		fitResortArea(lat, lon);
	}, [fitResortArea, ready, trip.lat, trip.lon, trip.resortName]);

	const greenKm = trip.slopes?.greenKm ?? 0;
	const blueKm = trip.slopes?.blueKm ?? 0;
	const redKm = trip.slopes?.redKm ?? 0;
	const blackKm = trip.slopes?.blackKm ?? 0;
	const slopeSum = Math.max(greenKm + blueKm + redKm + blackKm, 1);
	const displayKm = trip.pisteKm || greenKm + blueKm + redKm + blackKm;

	const segments = [
		{ label: green, km: greenKm, color: "#22C55E" },
		{ label: blue, km: blueKm, color: "#3185FA" },
		{ label: red, km: redKm, color: "#EF4444" },
		{ label: black, km: blackKm, color: "#0F172A" },
	] as const;

	const beginnerScore = trip.beginnerScore ?? 2;
	const apresScore = trip.apresSkiScore ?? 2;
	const transferScore = transferFit(trip.transfer.durationMinutes);

	return (
		<section
			data-mf="pistes-map"
			className="flex h-full min-h-[270px] flex-col overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]"
		>
			<div className="flex items-center justify-between gap-2 px-3.5 pt-3">
				<p className="text-[12px] font-semibold tracking-tight text-[#0F172A]">
					{title}
				</p>
				<p className="truncate text-[11px] font-medium text-[#64748B] tabular-nums">
					{displayKm} {kmLabel}
					{trip.lifts ? ` · ${trip.lifts} ${liftsLabel}` : ""}
				</p>
			</div>

			<div className="relative mt-2 min-h-[148px] flex-1">
				<div ref={containerRef} className="absolute inset-0 h-full w-full" />
				<div className="absolute right-2.5 top-2.5 flex flex-col gap-1">
					<button
						type="button"
						aria-label={zoomInLabel}
						onClick={() => mapRef.current?.zoomIn({ duration: 250 })}
						className="flex h-7 w-7 items-center justify-center rounded-lg border border-black/10 bg-white/90 text-[#0F172A] shadow-sm backdrop-blur-md transition-colors hover:bg-white"
					>
						<Plus className="h-3.5 w-3.5" />
					</button>
					<button
						type="button"
						aria-label={zoomOutLabel}
						onClick={() => mapRef.current?.zoomOut({ duration: 250 })}
						className="flex h-7 w-7 items-center justify-center rounded-lg border border-black/10 bg-white/90 text-[#0F172A] shadow-sm backdrop-blur-md transition-colors hover:bg-white"
					>
						<Minus className="h-3.5 w-3.5" />
					</button>
					<button
						type="button"
						aria-label={recenterLabel}
						onClick={() =>
							fitResortArea(trip.lat ?? 45.92, trip.lon ?? 6.87)
						}
						className="flex h-7 w-7 items-center justify-center rounded-lg border border-black/10 bg-white/90 text-[#0F172A] shadow-sm backdrop-blur-md transition-colors hover:bg-white"
					>
						<RotateCcw className="h-3.5 w-3.5" />
					</button>
				</div>
			</div>

			<div className="shrink-0 space-y-2.5 px-3.5 py-3">
				<div>
					<div className="flex h-2 w-full overflow-hidden rounded-full bg-[#F1F5F9]">
						{segments.map((seg) =>
							seg.km > 0 ? (
								<div
									key={seg.label}
									title={`${seg.label}: ${seg.km} ${kmLabel}`}
									style={{
										width: `${(seg.km / slopeSum) * 100}%`,
										background: seg.color,
									}}
									className="h-full first:rounded-l-full last:rounded-r-full"
								/>
							) : null,
						)}
					</div>
					<div className="mt-1.5 flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-[11px] text-[#475569] tabular-nums">
						{segments.map((seg) => (
							<span key={seg.label} className="inline-flex items-center gap-1">
								<span
									className="h-2 w-2 rounded-full"
									style={{ background: seg.color }}
								/>
								<span>{seg.label}</span>
								<strong className="font-semibold text-[#0F172A]">
									{seg.km}
								</strong>
							</span>
						))}
					</div>
				</div>

				<div className="grid grid-cols-3 gap-2 text-center text-[11px]">
					<div
						className={`rounded-xl border px-2 py-1.5 ${fitTone(beginnerScore)}`}
					>
						<p className="text-[10px] opacity-80">{beginners}</p>
						<p className="font-semibold">{fitLabel(beginnerScore, lang)}</p>
					</div>
					<div
						className={`rounded-xl border px-2 py-1.5 ${fitTone(apresScore)}`}
					>
						<p className="text-[10px] opacity-80">{apres}</p>
						<p className="font-semibold">{fitLabel(apresScore, lang)}</p>
					</div>
					<div
						className={`rounded-xl border px-2 py-1.5 ${fitTone(transferScore)}`}
					>
						<p className="text-[10px] opacity-80">{transferFitLabel}</p>
						<p className="font-semibold">{fitLabel(transferScore, lang)}</p>
					</div>
				</div>
			</div>
		</section>
	);
}
