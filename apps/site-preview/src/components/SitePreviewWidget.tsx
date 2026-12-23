import { useEffect, useRef, useState } from "react";
import { ExternalLink, Maximize2, Monitor, Smartphone, X } from "lucide-react";

export type DeviceMode = "desktop" | "mobile";

export interface SitePreviewWidgetProps {
	apiBaseUrl: string;
	url?: string;
	device?: string;
	toggle?: string;
	expand?: string;
	theme?: string;
	embedded?: boolean;
}

const SITE_ALIASES: Record<string, string> = {
	recetaspati: "https://recetaspati.com",
	"porfolio-recetaspati": "https://porfolio.recetaspati.com",
	perretex: "https://perretex.com",
	playground: "https://docs.clever.gy/playground",
	shrek: "https://shrek-atn.pages.dev",
	blurgy: "https://blurgy.pages.dev",
	mimo: "https://regalos.pages.dev",
	bombardino: "https://bombardino1.pages.dev",
	universitaurio: "https://universitaurio.pages.dev",
	alerami: "https://alerami.com/es/",
};

function resolveUrl(raw?: string): string {
	const cleaned = (raw || "https://recetaspati.com").trim();
	const alias = SITE_ALIASES[cleaned.toLowerCase()];
	if (alias) return alias;
	return /^https?:\/\//i.test(cleaned) ? cleaned : `https://${cleaned}`;
}

function displayDomain(fullUrl: string): string {
	try {
		const u = new URL(fullUrl);
		const path = u.pathname && u.pathname !== "/" ? u.pathname.replace(/\/$/, "") : "";
		return `${u.hostname.replace(/^www\./, "")}${path}`;
	} catch {
		return fullUrl;
	}
}

export function SitePreviewWidget({
	apiBaseUrl,
	url,
	device: initialDevice,
	toggle = "false",
	expand = "true",
}: SitePreviewWidgetProps) {
	const targetUrl = resolveUrl(url);
	const domain = displayDomain(targetUrl);
	const [device, setDevice] = useState<DeviceMode>(
		initialDevice === "mobile" ? "mobile" : "desktop",
	);
	const [loaded, setLoaded] = useState(false);
	const [error, setError] = useState(false);
	const dialogRef = useRef<HTMLDialogElement | null>(null);

	useEffect(() => {
		setDevice(initialDevice === "mobile" ? "mobile" : "desktop");
	}, [initialDevice]);

	const screenshotSrc = `${apiBaseUrl.replace(/\/$/, "")}/api/screenshot?url=${encodeURIComponent(targetUrl)}&device=${device}`;

	useEffect(() => {
		setLoaded(false);
		setError(false);
	}, [screenshotSrc]);

	const showToggle = toggle === "true";
	const showExpand = expand !== "false";

	const openDialog = () => {
		dialogRef.current?.showModal();
	};

	const closeDialog = () => {
		dialogRef.current?.close();
	};

	const renderDeviceStage = (inModal = false) => {
		if (device === "mobile") {
			return (
				<div
					className={`relative flex-1 w-full h-full flex items-center justify-center ${
						inModal ? "p-6" : "p-3.5"
					}`}
				>
					{/* iPhone Mockup Frame (true 9:19.5 ratio, Dynamic Island in top safe area) */}
					<div
						className={`relative flex flex-col bg-[#0c0d10] border-[2.5px] border-[#2c2f36] shadow-2xl overflow-hidden ${
							inModal
								? "h-[min(78vh,660px)] aspect-[9/19.5] rounded-[44px] p-[9px]"
								: "h-full max-h-[95%] max-w-[90%] aspect-[9/19.5] rounded-[34px] p-[7px]"
						}`}
					>
						{/* Screen */}
						<div
							className={`relative w-full h-full bg-white flex flex-col overflow-hidden ${
								inModal ? "rounded-[35px]" : "rounded-[27px]"
							}`}
						>
							{/* Top Safe-Area Bar with Dynamic Island (never overlaps site header) */}
							<div
								className={`relative shrink-0 w-full flex items-center justify-center bg-[#f8f6f1] ${
									inModal ? "h-[30px]" : "h-[22px]"
								}`}
							>
								<div
									className={`rounded-full bg-[#09090b] flex items-center justify-end pr-1.5 ${
										inModal ? "w-[84px] h-[18px]" : "w-[58px] h-[13px]"
									}`}
								>
									<span className="w-[4.5px] h-[4.5px] rounded-full bg-[#1e293b]" />
								</div>
							</div>

							{/* Mobile Screenshot Viewport */}
							<div className="relative flex-1 w-full bg-[#111318] overflow-hidden">
								{!loaded && !error && (
									<div className="absolute inset-0 bg-zinc-200/70 animate-pulse" />
								)}
								{error ? (
									<div className="w-full h-full flex flex-col items-center justify-center p-4 text-center gap-2 text-xs text-zinc-400">
										<span className="font-semibold text-zinc-200">{domain}</span>
										<span>Vista previa no disponible</span>
									</div>
								) : (
									<img
										src={screenshotSrc}
										alt={`${domain} (mobile)`}
										onLoad={() => setLoaded(true)}
										onError={() => setError(true)}
										className={`w-full h-full object-cover object-top transition-opacity duration-300 ${
											loaded ? "opacity-100" : "opacity-0"
										}`}
									/>
								)}
							</div>

							{/* Home indicator */}
							<div className="pointer-events-none absolute bottom-1.5 left-1/2 -translate-x-1/2 w-[34%] h-[3.5px] rounded-full bg-black/35" />
						</div>
					</div>
				</div>
			);
		}

		// Desktop minimalist browser window (preserves true 16:10 desktop aspect ratio — zero horizontal cropping!)
		return (
			<div
				className={`relative flex-1 w-full h-full flex items-center justify-center ${
					inModal ? "p-6" : "p-2.5"
				}`}
			>
				<div
					className={`w-full rounded-[14px] overflow-hidden flex flex-col border shadow-lg ${
						inModal ? "max-w-[900px]" : "max-h-full"
					}`}
					style={{
						background: "var(--mfe-surface, #141414)",
						borderColor: "var(--mfe-border, rgba(255,255,255,0.12))",
					}}
				>
					{/* Minimal Browser Topbar */}
					<div
						className="h-7 px-2.5 flex items-center justify-between gap-2 border-b shrink-0"
						style={{
							background: "var(--mfe-surface-subtle, rgba(255,255,255,0.05))",
							borderColor: "var(--mfe-border, rgba(255,255,255,0.1))",
						}}
					>
						<div className="flex items-center gap-1 shrink-0">
							<span className="w-2 h-2 rounded-full bg-zinc-400/55" />
							<span className="w-2 h-2 rounded-full bg-zinc-400/55" />
							<span className="w-2 h-2 rounded-full bg-zinc-400/55" />
						</div>

						<div
							className="flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-mono font-semibold truncate max-w-[70%] border"
							style={{
								background: "var(--mfe-surface, #141414)",
								borderColor: "var(--mfe-border, rgba(255,255,255,0.1))",
								color: "var(--mfe-fg, #ffffff)",
							}}
						>
							<span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
							<span className="truncate">{domain}</span>
						</div>

						<a
							href={targetUrl}
							target="_blank"
							rel="noopener noreferrer"
							aria-label={`Abrir ${domain}`}
							className="p-1 rounded-md opacity-70 hover:opacity-100 transition-opacity shrink-0"
							style={{ color: "var(--mfe-fg, #ffffff)" }}
						>
							<ExternalLink className="w-3 h-3" />
						</a>
					</div>

					{/* Desktop Screenshot Viewport — locked 16:10 ratio so left/right edges are NEVER cropped */}
					<div className="relative w-full aspect-[16/10] bg-zinc-900/10 overflow-hidden">
						{!loaded && !error && (
							<div className="absolute inset-0 bg-zinc-500/15 animate-pulse" />
						)}
						{error ? (
							<div className="w-full h-full flex flex-col items-center justify-center p-4 text-center gap-2 text-xs opacity-70">
								<span className="font-semibold">{domain}</span>
								<span>No se pudo cargar la captura</span>
							</div>
						) : (
							<img
								src={screenshotSrc}
								alt={`${domain} (desktop)`}
								onLoad={() => setLoaded(true)}
								onError={() => setError(true)}
								className={`w-full h-full object-cover object-top transition-opacity duration-300 ${
									loaded ? "opacity-100" : "opacity-0"
								}`}
							/>
						)}
					</div>
				</div>
			</div>
		);
	};

	return (
		<div
			className="relative w-full h-full flex flex-col overflow-hidden select-none"
			style={{
				background:
					"var(--mfe-surface-stage, radial-gradient(circle at 50% 45%, #242424 0%, #101010 100%))",
				color: "var(--mfe-fg, #ffffff)",
			}}
		>
			{renderDeviceStage(false)}

			{/* Controles mínimos flotantes abajo (regla AGENTS.md) */}
			<div className="absolute bottom-3 inset-x-3 z-20 flex items-center justify-between gap-2 pointer-events-none">
				{showToggle ? (
					<div className="pointer-events-auto inline-flex items-center h-9 p-1 rounded-full bg-black/70 backdrop-blur-md border border-white/15">
						<button
							type="button"
							onClick={() => setDevice("desktop")}
							aria-label="Desktop"
							className={`inline-flex items-center gap-1 h-7 px-2.5 rounded-full text-[11px] font-semibold transition-colors cursor-pointer ${
								device === "desktop"
									? "bg-white text-black"
									: "text-white/75 hover:text-white"
							}`}
						>
							<Monitor className="w-3.5 h-3.5" />
							<span>Web</span>
						</button>
						<button
							type="button"
							onClick={() => setDevice("mobile")}
							aria-label="Mobile"
							className={`inline-flex items-center gap-1 h-7 px-2.5 rounded-full text-[11px] font-semibold transition-colors cursor-pointer ${
								device === "mobile"
									? "bg-white text-black"
									: "text-white/75 hover:text-white"
							}`}
						>
							<Smartphone className="w-3.5 h-3.5" />
							<span>Móvil</span>
						</button>
					</div>
				) : (
					<span />
				)}

				<div className="pointer-events-auto inline-flex items-center gap-1.5">
					{showExpand && (
						<button
							type="button"
							onClick={openDialog}
							aria-label="Ampliar vista previa"
							className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-black/70 backdrop-blur-md border border-white/15 text-white hover:bg-white hover:text-black transition-colors cursor-pointer"
						>
							<Maximize2 className="w-3.5 h-3.5" />
						</button>
					)}
					<a
						href={targetUrl}
						target="_blank"
						rel="noopener noreferrer"
						aria-label={`Abrir ${domain}`}
						className="inline-flex items-center gap-1 h-9 px-3 rounded-full bg-white text-black text-[11px] font-bold hover:opacity-90 transition-opacity"
					>
						<span>Abrir</span>
						<ExternalLink className="w-3 h-3" />
					</a>
				</div>
			</div>

			{/* Top Layer native <dialog> para vista ampliada */}
			<dialog
				ref={dialogRef}
				onClick={(e) => {
					if (e.target === dialogRef.current) closeDialog();
				}}
				className="m-auto w-[min(92vw,960px)] h-[min(88vh,740px)] rounded-[22px] p-0 border border-white/15 bg-[#121316] text-white backdrop:bg-black/75 backdrop:backdrop-blur-sm overflow-hidden"
			>
				<div className="w-full h-full flex flex-col">
					<div className="h-12 px-4 flex items-center justify-between border-b border-white/10 shrink-0">
						<div className="flex items-center gap-2 min-w-0">
							<span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
							<span className="text-xs font-mono font-semibold truncate">{targetUrl}</span>
						</div>
						<div className="flex items-center gap-2">
							<div className="inline-flex items-center p-0.5 rounded-full bg-white/10 border border-white/10">
								<button
									type="button"
									onClick={() => setDevice("desktop")}
									className={`inline-flex items-center gap-1 h-7 px-2.5 rounded-full text-[11px] font-semibold cursor-pointer ${
										device === "desktop" ? "bg-white text-black" : "text-white/75"
									}`}
								>
									<Monitor className="w-3 h-3" />
									<span>Desktop</span>
								</button>
								<button
									type="button"
									onClick={() => setDevice("mobile")}
									className={`inline-flex items-center gap-1 h-7 px-2.5 rounded-full text-[11px] font-semibold cursor-pointer ${
										device === "mobile" ? "bg-white text-black" : "text-white/75"
									}`}
								>
									<Smartphone className="w-3 h-3" />
									<span>Mobile</span>
								</button>
							</div>
							<a
								href={targetUrl}
								target="_blank"
								rel="noopener noreferrer"
								className="inline-flex items-center gap-1 h-8 px-3 rounded-full bg-white text-black text-xs font-bold"
							>
								<span>Abrir</span>
								<ExternalLink className="w-3 h-3" />
							</a>
							<button
								type="button"
								onClick={closeDialog}
								aria-label="Cerrar"
								className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
							>
								<X className="w-4 h-4" />
							</button>
						</div>
					</div>
					<div className="flex-1 min-h-0 flex">{renderDeviceStage(true)}</div>
				</div>
			</dialog>
		</div>
	);
}
