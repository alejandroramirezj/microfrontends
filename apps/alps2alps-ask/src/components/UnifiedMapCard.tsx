import { Minus, Plus, RotateCcw } from "lucide-react";
import { LngLatBounds, Map, Marker } from "maplibre-gl";
import { useCallback, useEffect, useRef, useState } from "react";
import { formatTravelDuration, shortAirportName } from "../lib/duration";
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
import { cn } from "../lib/utils";
import type { TripOptionCard } from "../types";

interface TransferRoutePayload {
	airport: { code: string; name: string; lat: number; lon: number };
	resort: { id: string; name: string; lat: number; lon: number };
	geometry: { type: "LineString"; coordinates: [number, number][] };
	distanceKm: number;
	durationMinutes: number;
	source: "osrm" | "fallback";
}

export interface UnifiedMapCardProps {
	trip: TripOptionCard;
	apiBaseUrl: string;
	labels: {
		transferTab: string;
		pistesTab: string;
		minutes: string;
		km: string;
		loadingRoute: string;
		fromAirport: string;
		green: string;
		blue: string;
		red: string;
		black: string;
		zoomIn: string;
		zoomOut: string;
		recenter: string;
	};
}

export function UnifiedMapCard({
	trip,
	apiBaseUrl,
	labels,
}: UnifiedMapCardProps) {
	const [mode, setMode] = useState<"transfer" | "pistes">("transfer");
	const containerRef = useRef<HTMLDivElement | null>(null);
	const mapRef = useRef<Map | null>(null);
	const airportMarker = useRef<Marker | null>(null);
	const resortMarker = useRef<Marker | null>(null);
	const [route, setRoute] = useState<TransferRoutePayload | null>(null);
	const [ready, setReady] = useState(false);

	const fitTransferBounds = useCallback((currentRoute: TransferRoutePayload) => {
		const map = mapRef.current;
		if (!map || currentRoute.geometry.coordinates.length === 0) return;
		const bounds = currentRoute.geometry.coordinates.reduce(
			(acc, coord) => acc.extend(coord),
			new LngLatBounds(
				currentRoute.geometry.coordinates[0],
				currentRoute.geometry.coordinates[0],
			),
		);
		map.fitBounds(bounds, {
			padding: { top: 40, bottom: 48, left: 56, right: 56 },
			pitch: 45,
			duration: 750,
			maxZoom: 10.4,
		});
		map.resize();
	}, []);

	const fitPistesArea = useCallback((lat: number, lon: number) => {
		const map = mapRef.current;
		if (!map) return;
		const span = 0.032;
		map.fitBounds(
			new LngLatBounds([lon - span, lat - span], [lon + span, lat + span]),
			{
				padding: 18,
				pitch: 48,
				bearing: -16,
				duration: 750,
				maxZoom: 12.2,
			},
		);
		map.resize();
	}, []);

	// Single WebGL context shared by both Transfer route and 3D Pistes tabs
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
				zoom: 8.6,
				pitch: 45,
				bearing: -16,
				attributionControl: false,
				cooperativeGestures: false,
				canvasContextAttributes: { preserveDrawingBuffer: true },
			});
			mapRef.current = map;
			stopResize = observeMapResize(map, containerRef.current);
			map.on("load", () => {
				if (cancelled) return;
				addAlpineTerrain(map, 1.4);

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
					layout: { visibility: "none" },
					paint: { "raster-opacity": 1 },
				});

				map.addSource("transfer-route", {
					type: "geojson",
					data: {
						type: "Feature",
						properties: {},
						geometry: { type: "LineString", coordinates: [] },
					},
				});
				map.addLayer({
					id: "transfer-route-line",
					type: "line",
					source: "transfer-route",
					layout: { "line-cap": "round", "line-join": "round" },
					paint: {
						"line-color": "#0F172A",
						"line-width": 4.5,
						"line-opacity": 0.92,
					},
				});
				map.addLayer({
					id: "transfer-route-core",
					type: "line",
					source: "transfer-route",
					layout: { "line-cap": "round", "line-join": "round" },
					paint: {
						"line-color": "#3185FA",
						"line-width": 2.4,
					},
				});

				setReady(true);
				map.resize();
			});
		})();
		return () => {
			cancelled = true;
			stopResize?.();
			airportMarker.current?.remove();
			resortMarker.current?.remove();
			airportMarker.current = null;
			resortMarker.current = null;
			mapRef.current?.remove();
			mapRef.current = null;
			setReady(false);
		};
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, []);

	// Fetch transfer route when trip changes
	useEffect(() => {
		let cancelled = false;
		const params = new URLSearchParams({
			airport: trip.airportCode,
			resort: trip.resortId || trip.resortName,
		});
		if (typeof trip.lat === "number") params.set("resortLat", String(trip.lat));
		if (typeof trip.lon === "number") params.set("resortLon", String(trip.lon));
		if (typeof trip.airportLat === "number") {
			params.set("airportLat", String(trip.airportLat));
		}
		if (typeof trip.airportLon === "number") {
			params.set("airportLon", String(trip.airportLon));
		}
		if (trip.transfer.durationMinutes) {
			params.set("duration", String(trip.transfer.durationMinutes));
		}
		if (trip.transfer.distanceKm) {
			params.set("distance", String(trip.transfer.distanceKm));
		}
		(async () => {
			try {
				const res = await fetch(`${apiBaseUrl}/api/route?${params.toString()}`);
				if (!res.ok) throw new Error("route failed");
				const data = (await res.json()) as TransferRoutePayload;
				if (!cancelled) setRoute(data);
			} catch {
				if (!cancelled) setRoute(null);
			}
		})();
		return () => {
			cancelled = true;
		};
	}, [
		apiBaseUrl,
		trip.airportCode,
		trip.airportLat,
		trip.airportLon,
		trip.lat,
		trip.lon,
		trip.resortId,
		trip.resortName,
		trip.transfer.distanceKm,
		trip.transfer.durationMinutes,
	]);

	// Sync layers, markers, and camera whenever mode or route/trip changes
	useEffect(() => {
		const map = mapRef.current;
		if (!map || !ready) return;

		const isTransfer = mode === "transfer";
		if (map.getLayer("opensnow-pistes")) {
			map.setLayoutProperty(
				"opensnow-pistes",
				"visibility",
				isTransfer ? "none" : "visible",
			);
		}
		for (const layerId of ["transfer-route-line", "transfer-route-core"]) {
			if (map.getLayer(layerId)) {
				map.setLayoutProperty(
					layerId,
					"visibility",
					isTransfer ? "visible" : "none",
				);
			}
		}

		airportMarker.current?.remove();
		resortMarker.current?.remove();
		airportMarker.current = null;
		resortMarker.current = null;

		if (isTransfer && route) {
			const source = map.getSource("transfer-route") as
				| { setData: (data: unknown) => void }
				| undefined;
			source?.setData({
				type: "Feature",
				properties: {},
				geometry: route.geometry,
			});
			airportMarker.current = new Marker({
				element: makePin(
					`${route.airport.code} · ${shortAirportName(route.airport.name)}`,
					"airport",
				),
				anchor: "bottom",
			})
				.setLngLat([route.airport.lon, route.airport.lat])
				.addTo(map);
			resortMarker.current = new Marker({
				element: makePin(route.resort.name, "resort"),
				anchor: "bottom",
			})
				.setLngLat([route.resort.lon, route.resort.lat])
				.addTo(map);
			fitTransferBounds(route);
		} else {
			const lat = trip.lat ?? 45.92;
			const lon = trip.lon ?? 6.87;
			resortMarker.current = new Marker({
				element: makePin(trip.resortName, "resort"),
				anchor: "bottom",
			})
				.setLngLat([lon, lat])
				.addTo(map);
			fitPistesArea(lat, lon);
		}
	}, [
		fitPistesArea,
		fitTransferBounds,
		mode,
		ready,
		route,
		trip.lat,
		trip.lon,
		trip.resortName,
	]);

	const minutes = trip.transfer.durationMinutes ?? route?.durationMinutes;
	const km = route?.distanceKm ?? trip.transfer.distanceKm;
	const airportPlace = shortAirportName(trip.airportName) || trip.airportCode;
	const durationText =
		typeof minutes === "number" ? formatTravelDuration(minutes) : "";

	const greenKm = trip.slopes?.greenKm ?? 0;
	const blueKm = trip.slopes?.blueKm ?? 0;
	const redKm = trip.slopes?.redKm ?? 0;
	const blackKm = trip.slopes?.blackKm ?? 0;
	const slopeSum = Math.max(greenKm + blueKm + redKm + blackKm, 1);
	const displayPisteKm = trip.pisteKm || greenKm + blueKm + redKm + blackKm;

	const segments = [
		{ label: labels.green, km: greenKm, color: "#22C55E" },
		{ label: labels.blue, km: blueKm, color: "#3185FA" },
		{ label: labels.red, km: redKm, color: "#EF4444" },
		{ label: labels.black, km: blackKm, color: "#0F172A" },
	] as const;

	return (
		<section
			data-mf="unified-map"
			className="flex h-full min-h-[340px] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs"
		>
			<div className="flex items-center justify-between gap-2 border-b border-slate-100 px-3 py-2">
				<div
					role="tablist"
					className="inline-flex w-full rounded-lg bg-slate-100 p-0.5 text-[11.5px] font-medium"
				>
					<button
						type="button"
						role="tab"
						aria-selected={mode === "transfer"}
						onClick={() => setMode("transfer")}
						className={cn(
							"flex-1 rounded-md px-2.5 py-1 text-center transition-all",
							mode === "transfer"
								? "bg-white text-slate-950 shadow-2xs"
								: "text-slate-600 hover:text-slate-900",
						)}
					>
						{labels.transferTab}
						{durationText ? (
							<span className="ml-1 text-[10.5px] text-slate-500 tabular-nums">
								{durationText}
							</span>
						) : null}
					</button>
					<button
						type="button"
						role="tab"
						aria-selected={mode === "pistes"}
						onClick={() => setMode("pistes")}
						className={cn(
							"flex-1 rounded-md px-2.5 py-1 text-center transition-all",
							mode === "pistes"
								? "bg-white text-slate-950 shadow-2xs"
								: "text-slate-600 hover:text-slate-900",
						)}
					>
						{labels.pistesTab}
						{displayPisteKm > 0 ? (
							<span className="ml-1 text-[10.5px] text-slate-500 tabular-nums">
								{displayPisteKm} {labels.km}
							</span>
						) : null}
					</button>
				</div>
			</div>

			<div className="relative min-h-[225px] flex-1">
				<div ref={containerRef} className="absolute inset-0 h-full w-full" />
				<div className="absolute right-2.5 top-2.5 flex flex-col gap-1">
					<button
						type="button"
						aria-label={labels.zoomIn}
						onClick={() => mapRef.current?.zoomIn({ duration: 250 })}
						className="flex h-7 w-7 items-center justify-center rounded-lg border border-black/10 bg-white/90 text-slate-900 shadow-sm backdrop-blur-md transition-colors hover:bg-white"
					>
						<Plus className="h-3.5 w-3.5" />
					</button>
					<button
						type="button"
						aria-label={labels.zoomOut}
						onClick={() => mapRef.current?.zoomOut({ duration: 250 })}
						className="flex h-7 w-7 items-center justify-center rounded-lg border border-black/10 bg-white/90 text-slate-900 shadow-sm backdrop-blur-md transition-colors hover:bg-white"
					>
						<Minus className="h-3.5 w-3.5" />
					</button>
					<button
						type="button"
						aria-label={labels.recenter}
						onClick={() => {
							if (mode === "transfer" && route) fitTransferBounds(route);
							else fitPistesArea(trip.lat ?? 45.92, trip.lon ?? 6.87);
						}}
						className="flex h-7 w-7 items-center justify-center rounded-lg border border-black/10 bg-white/90 text-slate-900 shadow-sm backdrop-blur-md transition-colors hover:bg-white"
					>
						<RotateCcw className="h-3.5 w-3.5" />
					</button>
				</div>

				{mode === "transfer" && (
					<div className="pointer-events-none absolute bottom-2.5 left-2.5 right-2.5 flex justify-start">
						<div className="rounded-full border border-white/15 bg-slate-900/80 px-2.5 py-1 text-[11px] font-medium text-white backdrop-blur-md tabular-nums">
							{route || minutes ? (
								<>
									{durationText || `${minutes} ${labels.minutes}`}
									{km ? ` · ${Math.round(km)} ${labels.km}` : ""}
									{` · ${labels.fromAirport} ${airportPlace}`}
								</>
							) : (
								labels.loadingRoute
							)}
						</div>
					</div>
				)}
			</div>

			<div className="shrink-0 border-t border-slate-100 px-3 py-2.5">
				<div className="flex h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
					{segments.map((seg) =>
						seg.km > 0 ? (
							<div
								key={seg.label}
								title={`${seg.label}: ${seg.km} ${labels.km}`}
								style={{
									width: `${(seg.km / slopeSum) * 100}%`,
									background: seg.color,
								}}
								className="h-full"
							/>
						) : null,
					)}
				</div>
				<div className="mt-1.5 flex flex-wrap items-center justify-between gap-x-2 text-[10.5px] text-slate-500 tabular-nums">
					{segments.map((seg) => (
						<span key={seg.label} className="inline-flex items-center gap-1">
							<span
								className="h-1.5 w-1.5 rounded-full"
								style={{ background: seg.color }}
							/>
							<span>{seg.label}</span>
							<strong className="font-semibold text-slate-800">{seg.km}</strong>
						</span>
					))}
				</div>
			</div>
		</section>
	);
}
