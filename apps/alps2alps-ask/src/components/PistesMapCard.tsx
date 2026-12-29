import { LngLatBounds, Map, Marker } from "maplibre-gl";
import { useEffect, useRef, useState } from "react";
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
}: PistesMapCardProps) {
	const containerRef = useRef<HTMLDivElement | null>(null);
	const mapRef = useRef<Map | null>(null);
	const markerRef = useRef<Marker | null>(null);
	const [ready, setReady] = useState(false);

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
		// Keep a single WebGL context; resort changes fly the existing map.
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
		const span = 0.034;
		map.fitBounds(
			new LngLatBounds([lon - span, lat - span], [lon + span, lat + span]),
			{
				padding: 18,
				pitch: 48,
				bearing: -16,
				duration: 1100,
				maxZoom: 12.2,
			},
		);
		map.resize();
	}, [ready, trip.lat, trip.lon, trip.resortName]);

	const slopeMax = trip.slopes
		? Math.max(
				trip.slopes.greenKm,
				trip.slopes.blueKm,
				trip.slopes.redKm,
				trip.slopes.blackKm,
				1,
			)
		: 1;
	const totalKm =
		(trip.slopes?.greenKm ?? 0) +
		(trip.slopes?.blueKm ?? 0) +
		(trip.slopes?.redKm ?? 0) +
		(trip.slopes?.blackKm ?? 0);

	return (
		<section
			data-mf="pistes-map"
			className="flex h-full min-h-[280px] flex-col overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white"
		>
			<p className="px-3 pt-3 text-[11px] font-semibold tracking-[0.08em] text-[#64748B]">
				{title}
			</p>
			<div className="relative mt-2 min-h-[168px] flex-[1_1_46%]">
				<div ref={containerRef} className="absolute inset-0 h-full w-full" />
			</div>
			<div className="shrink-0 space-y-1.5 p-3">
				<p className="text-[12px] text-[#0F172A]">
					{trip.minElevationM}–{trip.maxElevationM} m · {trip.pisteKm || totalKm}{" "}
					{kmLabel}
					{trip.lifts ? ` · ${trip.lifts} ${liftsLabel}` : ""}
				</p>
				{(
					[
						[green, trip.slopes?.greenKm ?? 0, "#22C55E"],
						[blue, trip.slopes?.blueKm ?? 0, "#3185FA"],
						[red, trip.slopes?.redKm ?? 0, "#EF4444"],
						[black, trip.slopes?.blackKm ?? 0, "#0F172A"],
					] as const
				).map(([label, km, color]) => (
					<div key={label}>
						<div className="mb-1 flex justify-between text-[11px] text-[#64748B]">
							<span>{label}</span>
							<span>
								{km} {kmLabel}
							</span>
						</div>
						<div className="h-1.5 rounded-full bg-[#F1F5F9]">
							<div
								className="h-1.5 rounded-full"
								style={{
									width: `${Math.max(6, (km / slopeMax) * 100)}%`,
									background: color,
								}}
							/>
						</div>
					</div>
				))}
				<div className="grid grid-cols-3 gap-2 pt-0.5 text-center text-[11px]">
					<div className="rounded-xl bg-[#F8FAFC] p-2">
						<p className="text-[#64748B]">{beginners}</p>
						<p className="font-semibold text-[#0F172A]">
							{fitLabel(trip.beginnerScore ?? 2, lang)}
						</p>
					</div>
					<div className="rounded-xl bg-[#F8FAFC] p-2">
						<p className="text-[#64748B]">{apres}</p>
						<p className="font-semibold text-[#0F172A]">
							{fitLabel(trip.apresSkiScore ?? 2, lang)}
						</p>
					</div>
					<div className="rounded-xl bg-[#F8FAFC] p-2">
						<p className="text-[#64748B]">{transferFitLabel}</p>
						<p className="font-semibold text-[#0F172A]">
							{fitLabel(transferFit(trip.transfer.durationMinutes), lang)}
						</p>
					</div>
				</div>
			</div>
		</section>
	);
}
