import { Pause, Play } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

const MODEL_VIEWER_SCRIPT_ID = "mfe-google-model-viewer";
const MODEL_VIEWER_SRC =
	"https://ajax.googleapis.com/ajax/libs/model-viewer/4.0.0/model-viewer.min.js";
const R2_MODELS_BASE = "https://media.alerami.com/assets/3d";

const MODEL_CATALOG: Record<string, { title: string; subtitle: string }> = {
	alejandroramirez: {
		title: "La Mosca Boxeadora",
		subtitle: "Alejandro Ramírez · 3D",
	},
	juan: { title: "El Microondas", subtitle: "Juan · 3D" },
	maca: { title: "Pelota de Voleibol", subtitle: "Macarena · 3D" },
	"alex-graciano": { title: "El Aceitero", subtitle: "Alex Graciano · 3D" },
	ana: { title: "La Leona Escaladora", subtitle: "Ana · 3D" },
	beltran: { title: "El Rey de los Hilos", subtitle: "Beltrán · 3D" },
	gonzalo: { title: "Sano como un Brócoli", subtitle: "Gonzalo · 3D" },
	jesus: { title: "El Alma de la Cruzcampo", subtitle: "Jesús · 3D" },
	joseluis: { title: "La Impresora Eterna", subtitle: "José Luis · 3D" },
	manu: { title: "El Músculo", subtitle: "Manuel · 3D" },
};

function ensureModelViewerLoaded(): Promise<void> {
	if (typeof window === "undefined") return Promise.resolve();
	if (customElements.get("model-viewer")) return Promise.resolve();

	return new Promise((resolve) => {
		let script = document.getElementById(
			MODEL_VIEWER_SCRIPT_ID,
		) as HTMLScriptElement | null;

		if (!script) {
			script = document.createElement("script");
			script.id = MODEL_VIEWER_SCRIPT_ID;
			script.type = "module";
			script.src = MODEL_VIEWER_SRC;
			document.head.appendChild(script);
		}

		if (customElements.get("model-viewer")) {
			resolve();
			return;
		}

		customElements
			.whenDefined("model-viewer")
			.then(() => resolve())
			.catch(() => resolve());
	});
}

export interface Alejandro3DWidgetProps {
	embedded?: boolean;
	className?: string;
	model?: string;
	title?: string;
	subtitle?: string;
	lang?: string;
}

export function Alejandro3DWidget({
	embedded = false,
	className,
	model = "alejandroramirez",
	title,
	subtitle,
	lang,
}: Alejandro3DWidgetProps) {
	const isEn = Boolean(lang?.toLowerCase().startsWith("en"));
	const cleanModel = model.replace(/[^a-zA-Z0-9_-]/g, "") || "alejandroramirez";
	const meta = MODEL_CATALOG[cleanModel] ?? {
		title: cleanModel,
		subtitle: isEn ? "3D Figure" : "Figura 3D",
	};
	const displayTitle = title || meta.title;
	const displaySubtitle = subtitle || meta.subtitle;
	const glbUrl = `${R2_MODELS_BASE}/${cleanModel}.glb`;

	const stageRef = useRef<HTMLDivElement | null>(null);
	const viewerRef = useRef<HTMLElement | null>(null);
	const [ready, setReady] = useState(false);
	const [loaded, setLoaded] = useState(false);
	const [autoRotate, setAutoRotate] = useState(true);

	useEffect(() => {
		let cancelled = false;
		void ensureModelViewerLoaded().then(() => {
			if (!cancelled) setReady(true);
		});
		return () => {
			cancelled = true;
		};
	}, []);

	useEffect(() => {
		if (!ready || !stageRef.current) return;
		const stage = stageRef.current;
		setLoaded(false);

		const mv = document.createElement("model-viewer");
		mv.setAttribute("src", glbUrl);
		mv.setAttribute("alt", displayTitle);
		mv.setAttribute("camera-controls", "");
		mv.setAttribute("touch-action", "pan-y");
		mv.setAttribute("shadow-intensity", "1");
		mv.setAttribute("exposure", "1.05");
		mv.setAttribute("ar", "");
		mv.setAttribute("ar-modes", "webxr scene-viewer quick-look");
		mv.setAttribute("interaction-prompt", "none");
		mv.setAttribute("rotation-per-second", "24deg");
		if (autoRotate) {
			mv.setAttribute("auto-rotate", "");
		}
		mv.style.width = "100%";
		mv.style.height = "100%";
		mv.style.display = "block";
		mv.style.background = "transparent";

		const onLoad = () => setLoaded(true);
		mv.addEventListener("load", onLoad);

		stage.innerHTML = "";
		stage.appendChild(mv);
		viewerRef.current = mv;

		return () => {
			mv.removeEventListener("load", onLoad);
			stage.innerHTML = "";
			viewerRef.current = null;
		};
	}, [ready, glbUrl, displayTitle]);

	useEffect(() => {
		const mv = viewerRef.current;
		if (!mv) return;
		if (autoRotate) {
			mv.setAttribute("auto-rotate", "");
		} else {
			mv.removeAttribute("auto-rotate");
		}
	}, [autoRotate]);

	return (
		<article
			className={cn(
				"group relative flex flex-1 flex-col overflow-hidden select-none transition-colors duration-200",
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
			{/* 3D Studio canvas */}
			<div
				className="relative flex-1 w-full"
				style={{
					background:
						"var(--mfe-surface-stage, radial-gradient(circle at 50% 42%, #282828 0%, #101010 100%))",
				}}
			>
				<div
					ref={stageRef}
					className="absolute inset-0 pb-16"
				/>

				{!loaded && (
					<div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-2 pb-16">
						<div
							className="h-7 w-7 animate-spin rounded-full border-2"
							style={{
								borderColor: "var(--mfe-border, rgba(255,255,255,0.2))",
								borderTopColor: "var(--mfe-fg, #ffffff)",
							}}
						/>
						<span
							className="text-[11px] font-medium"
							style={{ color: "var(--mfe-fg-muted, rgba(255,255,255,0.5))" }}
						>
							{isEn ? "Loading 3D model..." : "Cargando modelo 3D..."}
						</span>
					</div>
				)}
			</div>

			{/* Bottom gradient + title + play/pause rotation */}
			<div
				className="pointer-events-none absolute inset-x-0 bottom-0 h-28"
				style={{
					background:
						"var(--mfe-scrim, linear-gradient(to top, rgba(16,16,16,0.96) 0%, rgba(16,16,16,0.6) 55%, transparent 100%))",
				}}
			/>

			<div className="relative z-10 mt-auto flex items-end justify-between gap-3 p-5">
				<div className="min-w-0 space-y-0.5">
					<h2
						className="truncate text-[17px] font-semibold tracking-[-0.3px] leading-tight"
						style={{ color: "var(--mfe-fg, #ffffff)" }}
					>
						{displayTitle}
					</h2>
					<p
						className="truncate text-[13px]"
						style={{ color: "var(--mfe-fg-muted, rgba(255,255,255,0.6))" }}
					>
						{displaySubtitle}
					</p>
				</div>

				<button
					type="button"
					onClick={() => setAutoRotate((r) => !r)}
					aria-label={
						autoRotate
							? isEn
								? "Pause rotation"
								: "Pausar rotación"
							: isEn
								? "Enable rotation"
								: "Activar rotación"
					}
					title={
						autoRotate
							? isEn
								? "Pause rotation"
								: "Pausar rotación"
							: isEn
								? "Auto-rotate"
								: "Girar automáticamente"
					}
					className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full transition-opacity duration-150 hover:opacity-90 active:scale-[0.95]"
					style={{
						backgroundColor: "var(--mfe-btn-bg, #ffffff)",
						color: "var(--mfe-btn-fg, #000000)",
					}}
				>
					{autoRotate ? (
						<Pause className="h-3.5 w-3.5" />
					) : (
						<Play className="h-3.5 w-3.5 translate-x-[0.5px]" />
					)}
				</button>
			</div>
		</article>
	);
}
