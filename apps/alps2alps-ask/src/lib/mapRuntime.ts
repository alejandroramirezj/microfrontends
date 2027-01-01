import { Map, setWorkerUrl } from "maplibre-gl";
import maplibreCss from "maplibre-gl/dist/maplibre-gl.css?inline";

export const OPENFREEMAP_STYLE = "https://tiles.openfreemap.org/styles/bright";
export const TERRARIUM_TILES =
	"https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png";
export const OPENSNOWMAP_TILES =
	"https://tiles.opensnowmap.org/pistes/{z}/{x}/{y}.png";
export const OPENSNOWMAP_ATTRIBUTION =
	"© OpenSnowMap / OpenStreetMap";

const CSS_ATTR = "data-alps-maplibre-css";
let workerReady: Promise<void> | null = null;

export function ensureMaplibreCss(node: Element) {
	const root = node.getRootNode();
	if (root instanceof ShadowRoot) {
		if (root.querySelector(`style[${CSS_ATTR}]`)) return;
		const style = document.createElement("style");
		style.setAttribute(CSS_ATTR, "1");
		style.textContent = maplibreCss;
		root.appendChild(style);
		return;
	}
	if (document.querySelector(`style[${CSS_ATTR}]`)) return;
	const style = document.createElement("style");
	style.setAttribute(CSS_ATTR, "1");
	style.textContent = maplibreCss;
	document.head.appendChild(style);
}

function maplibreWorkerHref(): string {
	const moduleUrl = new URL(import.meta.url);
	return moduleUrl.pathname.includes("/assets/")
		? new URL("../maplibre-gl-worker.mjs", moduleUrl).toString()
		: new URL("./maplibre-gl-worker.mjs", moduleUrl).toString();
}

export function ensureMaplibreWorker(): Promise<void> {
	if (!workerReady) {
		workerReady = (async () => {
			const workerHref = maplibreWorkerHref();
			const res = await fetch(workerHref, {
				mode: "cors",
				credentials: "omit",
			});
			if (!res.ok) {
				throw new Error(`MapLibre worker failed to load (${res.status})`);
			}
			const code = await res.text();
			const blobUrl = URL.createObjectURL(
				new Blob([code], { type: "application/javascript" }),
			);
			setWorkerUrl(blobUrl);
		})();
	}
	return workerReady;
}

export function addAlpineTerrain(map: Map, exaggeration: number) {
	if (!map.getSource("terrain-dem")) {
		map.addSource("terrain-dem", {
			type: "raster-dem",
			tiles: [TERRARIUM_TILES],
			encoding: "terrarium",
			tileSize: 256,
			maxzoom: 15,
			attribution: "Terrain: AWS / Mapzen",
		});
	}
	map.setTerrain({ source: "terrain-dem", exaggeration });
	if (!map.getLayer("hillshade")) {
		const firstSymbol = map
			.getStyle()
			.layers?.find((layer) => layer.type === "symbol")?.id;
		map.addLayer(
			{
				id: "hillshade",
				type: "hillshade",
				source: "terrain-dem",
				paint: {
					"hillshade-exaggeration": 0.38,
					"hillshade-shadow-color": "#1e293b",
				},
			},
			firstSymbol,
		);
	}
}

export function observeMapResize(map: Map, node: HTMLElement): () => void {
	const resize = () => {
		try {
			map.resize();
		} catch {
			// map may already be removed
		}
	};
	const observer = new ResizeObserver(resize);
	observer.observe(node);
	window.addEventListener("resize", resize);
	return () => {
		observer.disconnect();
		window.removeEventListener("resize", resize);
	};
}

export function makePin(label: string, tone: "airport" | "resort"): HTMLDivElement {
	const el = document.createElement("div");
	el.className = "alps-map-pin";
	el.dataset.tone = tone;
	const dot = document.createElement("span");
	dot.className = "alps-map-pin-dot";
	const text = document.createElement("span");
	text.className = "alps-map-pin-label";
	text.textContent = label;
	el.appendChild(dot);
	el.appendChild(text);
	return el;
}
