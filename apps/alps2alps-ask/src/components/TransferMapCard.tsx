import { LngLatBounds, Map, Marker } from "maplibre-gl";
import { useEffect, useRef, useState } from "react";
import {
	OPENFREEMAP_STYLE,
	addAlpineTerrain,
	ensureMaplibreCss,
	ensureMaplibreWorker,
	makePin,
	observeMapResize,
} from "../lib/mapRuntime";
import { formatTravelDuration, shortAirportName } from "../lib/duration";
import type { TripOptionCard } from "../types";

interface TransferRoutePayload {
	airport: { code: string; name: string; lat: number; lon: number };
	resort: { id: string; name: string; lat: number; lon: number };
	geometry: { type: "LineString"; coordinates: [number, number][] };
	distanceKm: number;
	durationMinutes: number;
	source: "osrm" | "fallback";
}

export interface TransferMapCardProps {
	trip: TripOptionCard;
	apiBaseUrl: string;
	title: string;
	minutesLabel: string;
	kmLabel: string;
	loadingLabel: string;
	fromAirportLabel: string;
}

export function TransferMapCard({
	trip,
	apiBaseUrl,
	title,
	minutesLabel,
	kmLabel,
	loadingLabel,
	fromAirportLabel,
}: TransferMapCardProps) {
	const containerRef = useRef<HTMLDivElement | null>(null);
	const mapRef = useRef<Map | null>(null);
	const airportMarker = useRef<Marker | null>(null);
	const resortMarker = useRef<Marker | null>(null);
	const [route, setRoute] = useState<TransferRoutePayload | null>(null);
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
				zoom: 8.2,
				pitch: 45,
				bearing: -18,
				attributionControl: false,
				cooperativeGestures: false,
				canvasContextAttributes: { preserveDrawingBuffer: true },
			});
			mapRef.current = map;
			stopResize = observeMapResize(map, containerRef.current);
			map.on("load", () => {
				if (cancelled) return;
				addAlpineTerrain(map, 1.35);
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
		// Map instance is created once; trip changes update sources below.
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, []);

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

	useEffect(() => {
		const map = mapRef.current;
		if (!map || !ready || !route) return;
		const source = map.getSource("transfer-route") as
			| { setData: (data: unknown) => void }
			| undefined;
		source?.setData({
			type: "Feature",
			properties: {},
			geometry: route.geometry,
		});

		airportMarker.current?.remove();
		resortMarker.current?.remove();
		airportMarker.current = new Marker({
			element: makePin(`${route.airport.code} · ${route.airport.name}`, "airport"),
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

		const bounds = route.geometry.coordinates.reduce(
			(acc, coord) => acc.extend(coord),
			new LngLatBounds(
				route.geometry.coordinates[0],
				route.geometry.coordinates[0],
			),
		);
		map.fitBounds(bounds, {
			padding: { top: 44, bottom: 44, left: 72, right: 64 },
			pitch: 45,
			duration: 900,
			maxZoom: 10.4,
		});
		map.resize();
	}, [ready, route]);

	const minutes = route?.durationMinutes ?? trip.transfer.durationMinutes;
	const km = route?.distanceKm ?? trip.transfer.distanceKm;
	const airportPlace = shortAirportName(trip.airportName) || trip.airportCode;
	const durationText =
		typeof minutes === "number" ? formatTravelDuration(minutes) : "";

	return (
		<section
			data-mf="transfer-map"
			className="flex h-full min-h-[280px] flex-col overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white"
		>
			<p className="px-3 pt-3 text-[11px] font-semibold tracking-[0.08em] text-[#64748B]">
				{title}
			</p>
			<div className="relative mt-2 min-h-[180px] flex-1">
				<div ref={containerRef} className="absolute inset-0 h-full w-full" />
				<div className="pointer-events-none absolute bottom-3 left-3 right-3 flex justify-start">
					<div className="rounded-full border border-white/15 bg-black/65 px-3 py-1.5 text-[11px] font-medium text-white backdrop-blur-md">
						{route || minutes ? (
							<>
								{durationText || `${minutes} ${minutesLabel}`}
								{km ? ` · ${Math.round(km)} ${kmLabel}` : ""}
								{` · ${fromAirportLabel} ${airportPlace}`}
							</>
						) : (
							loadingLabel
						)}
					</div>
				</div>
			</div>
		</section>
	);
}
