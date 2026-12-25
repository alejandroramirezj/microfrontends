import { useEffect, useRef, useState } from "react";
import { ExternalLink, Layers, Monitor, Smartphone, X } from "lucide-react";

export type DeviceMode = "desktop" | "mobile" | "both";

export interface SitePreviewWidgetProps {
	apiBaseUrl: string;
	url?: string;
	device?: string;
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

function parseDevice(raw?: string): DeviceMode {
	if (raw === "mobile" || raw === "both") return raw;
	return "desktop";
}

function PhoneMockup({
	src,
	frameSrc,
	domain,
	className = "",
}: {
	src: string;
	frameSrc: string;
	domain: string;
	className?: string;
}) {
	const imgRef = useRef<HTMLImageElement | null>(null);
	const [loaded, setLoaded] = useState(false);
	const [error, setError] = useState(false);
	const [retryCount, setRetryCount] = useState(0);

	const effectiveSrc = retryCount > 0 ? `${src}&r=${retryCount}` : src;

	useEffect(() => {
		setRetryCount(0);
		setError(false);
		const el = imgRef.current;
		if (el && el.complete && el.naturalWidth > 0) {
			setLoaded(true);
		} else {
			setLoaded(false);
		}
	}, [src]);

	return (
		<div
			className={`relative aspect-[389/800] select-none ${className}`}
			style={{
				filter: "drop-shadow(0 18px 34px rgba(0, 0, 0, 0.42))",
			}}
		>
			{/* Screen layer positioned behind the real transparent iPhone 18 Pro frame */}
			<div
				className="absolute flex flex-col overflow-hidden bg-[#111318]"
				style={{
					top: "1.5%",
					bottom: "1.5%",
					left: "3.7%",
					right: "3.7%",
					borderRadius: "12% / 5.8%",
				}}
			>
				{/* iOS Safe-Area strip behind Dynamic Island, auto-matching the site's top 1px background */}
				<div
					className="relative w-full shrink-0 overflow-hidden"
					style={{ height: "6.4%" }}
				>
					{loaded && !error && (
						<img
							src={effectiveSrc}
							alt=""
							aria-hidden="true"
							className="w-full h-full object-cover object-top scale-y-[50] origin-top"
						/>
					)}
				</div>

				{/* Mobile Screenshot cleanly below Dynamic Island */}
				<div className="relative flex-1 min-h-0 w-full overflow-hidden">
					{!loaded && !error && (
						<div className="absolute inset-0 bg-zinc-200/70 animate-pulse" />
					)}
					{error ? (
						<div className="w-full h-full flex flex-col items-center justify-center p-2 text-center gap-1 text-[10px] text-zinc-400">
							<span className="font-semibold text-zinc-200 truncate max-w-full">
								{domain}
							</span>
						</div>
					) : (
						<img
							ref={imgRef}
							src={effectiveSrc}
							alt={`${domain} (mobile)`}
							onLoad={() => setLoaded(true)}
							onError={() => {
								if (retryCount < 2) {
									setTimeout(() => setRetryCount((c) => c + 1), 2200);
								} else {
									setError(true);
								}
							}}
							className={`w-full h-full object-cover object-top transition-opacity duration-200 ${
								loaded ? "opacity-100" : "opacity-0"
							}`}
						/>
					)}
				</div>
			</div>

			{/* Real iPhone 18 Pro transparent frame overlay from Mobile Simulator */}
			<img
				src={frameSrc}
				alt=""
				aria-hidden="true"
				draggable={false}
				className="pointer-events-none relative z-10 block w-full h-full object-contain"
			/>
		</div>
	);
}

function DesktopBrowserFrame({
	src,
	frameSrc,
	domain,
	className = "",
}: {
	src: string;
	frameSrc: string;
	domain: string;
	className?: string;
}) {
	const imgRef = useRef<HTMLImageElement | null>(null);
	const [loaded, setLoaded] = useState(false);
	const [error, setError] = useState(false);
	const [retryCount, setRetryCount] = useState(0);

	const effectiveSrc = retryCount > 0 ? `${src}&r=${retryCount}` : src;

	useEffect(() => {
		setRetryCount(0);
		setError(false);
		const el = imgRef.current;
		if (el && el.complete && el.naturalWidth > 0) {
			setLoaded(true);
		} else {
			setLoaded(false);
		}
	}, [src]);

	return (
		<div
			className={`relative aspect-[800/484] w-full select-none ${className}`}
			style={{
				filter: "drop-shadow(0 18px 34px rgba(0, 0, 0, 0.36))",
			}}
		>
			{/* Screen layer positioned behind the real transparent MacBook Pro M5 frame */}
			<div
				className="absolute flex flex-col overflow-hidden bg-[#111318]"
				style={{
					top: "1.6%",
					bottom: "8.2%",
					left: "8.2%",
					right: "8.2%",
					borderRadius: "2.2% / 3.4%",
				}}
			>
				{/* Subtle macOS camera pill safe-area strip auto-matching the site's top 1px background */}
				<div
					className="relative w-full shrink-0 overflow-hidden"
					style={{ height: "3.8%" }}
				>
					{loaded && !error && (
						<img
							src={effectiveSrc}
							alt=""
							aria-hidden="true"
							className="w-full h-full object-cover object-top scale-y-[50] origin-top"
						/>
					)}
				</div>

				{/* Desktop Screenshot cleanly below the camera pill */}
				<div className="relative flex-1 min-h-0 w-full overflow-hidden">
					{!loaded && !error && (
						<div className="absolute inset-0 bg-zinc-500/15 animate-pulse" />
					)}
					{error ? (
						<div className="w-full h-full flex flex-col items-center justify-center p-4 text-center gap-1 text-xs opacity-70">
							<span className="font-semibold">{domain}</span>
							<span>Vista previa no disponible</span>
						</div>
					) : (
						<img
							ref={imgRef}
							src={effectiveSrc}
							alt={`${domain} (desktop)`}
							onLoad={() => setLoaded(true)}
							onError={() => {
								if (retryCount < 2) {
									setTimeout(() => setRetryCount((c) => c + 1), 2200);
								} else {
									setError(true);
								}
							}}
							className={`w-full h-full object-cover object-top transition-opacity duration-200 ${
								loaded ? "opacity-100" : "opacity-0"
							}`}
						/>
					)}
				</div>
			</div>

			{/* Real MacBook Pro 16" M5 (2026) transparent frame overlay from Mobile Simulator */}
			<img
				src={frameSrc}
				alt=""
				aria-hidden="true"
				draggable={false}
				className="pointer-events-none relative z-10 block w-full h-full object-contain"
			/>
		</div>
	);
}

export function SitePreviewWidget({
	apiBaseUrl,
	url,
	device: initialDevice,
}: SitePreviewWidgetProps) {
	const targetUrl = resolveUrl(url);
	const domain = displayDomain(targetUrl);
	const baseDevice = parseDevice(initialDevice);
	const [modalDevice, setModalDevice] = useState<DeviceMode>(baseDevice);
	const dialogRef = useRef<HTMLDialogElement | null>(null);

	useEffect(() => {
		setModalDevice(parseDevice(initialDevice));
	}, [initialDevice]);

	const base = apiBaseUrl.replace(/\/$/, "");
	const desktopSrc = `${base}/api/screenshot?url=${encodeURIComponent(targetUrl)}&device=desktop`;
	const mobileSrc = `${base}/api/screenshot?url=${encodeURIComponent(targetUrl)}&device=mobile`;
	const iphoneFrameSrc = `${base}/iphone-18-pro-frame.png`;
	const macbookFrameSrc = `${base}/macbook-pro-frame.png`;

	const openDialog = () => {
		setModalDevice(baseDevice);
		dialogRef.current?.showModal();
	};

	const closeDialog = () => {
		dialogRef.current?.close();
	};

	const renderStage = (mode: DeviceMode, inModal: boolean) => {
		if (mode === "mobile") {
			return (
				<div
					className={`w-full h-full flex items-center justify-center ${
						inModal ? "p-6" : "px-3 pt-5 pb-3"
					}`}
				>
					<PhoneMockup
						src={mobileSrc}
						frameSrc={iphoneFrameSrc}
						domain={domain}
						className={
							inModal
								? "h-[min(76vh,660px)] w-auto"
								: "h-full max-h-full max-w-full w-auto transition-transform duration-500 ease-out group-hover:-translate-y-1.5 group-hover:scale-[1.02]"
						}
					/>
				</div>
			);
		}

		if (mode === "both") {
			if (inModal) {
				return (
					<div className="w-full h-full flex items-center justify-center p-8">
						<div className="relative w-full max-w-[940px] flex items-end">
							{/* MacBook Pro on the left (~92% width) */}
							<div className="w-[92%] pb-[1%]">
								<DesktopBrowserFrame
									src={desktopSrc}
									frameSrc={macbookFrameSrc}
									domain={domain}
								/>
							</div>
							{/* Overlapping iPhone 18 Pro mockup on the right (~22% width) */}
							<div className="absolute right-0 bottom-0 w-[22%] z-10">
								<PhoneMockup
									src={mobileSrc}
									frameSrc={iphoneFrameSrc}
									domain={domain}
									className="w-full"
								/>
							</div>
						</div>
					</div>
				);
			}

			// Bento / Card view: full-bleed asymmetric layered composition with top clearance for floating pills
			return (
				<div className="relative w-full h-full flex items-end justify-start overflow-hidden pt-[18%]">
					{/* MacBook Pro bleeding softly off bottom-left for +40% larger readable screen */}
					<div className="w-[116%] shrink-0 -ml-[14%] -mb-[3%] transition-transform duration-500 ease-out group-hover:-translate-y-1">
						<DesktopBrowserFrame
							src={desktopSrc}
							frameSrc={macbookFrameSrc}
							domain={domain}
						/>
					</div>

					{/* Larger iPhone 18 Pro in foreground on bottom-right with layered hover parallax */}
					<div
						className="absolute right-[3.5%] -bottom-[4%] w-[33%] z-10 transition-transform duration-500 ease-out group-hover:-translate-y-2.5 group-hover:scale-[1.02]"
						style={{
							filter: "drop-shadow(0 24px 34px rgba(0, 0, 0, 0.32))",
						}}
					>
						<PhoneMockup
							src={mobileSrc}
							frameSrc={iphoneFrameSrc}
							domain={domain}
							className="w-full"
						/>
					</div>
				</div>
			);
		}

		// Desktop only
		return (
			<div
				className={`w-full h-full flex items-center justify-center ${
					inModal ? "p-6" : "px-1.5 pt-6 pb-2"
				}`}
			>
				<DesktopBrowserFrame
					src={desktopSrc}
					frameSrc={macbookFrameSrc}
					domain={domain}
					className={
						inModal
							? "max-w-[920px]"
							: "transition-transform duration-500 ease-out group-hover:-translate-y-1 group-hover:scale-[1.02]"
					}
				/>
			</div>
		);
	};

	return (
		<>
			{/* Toda la tarjeta es clicable para ampliar — cero botones sueltos por fuera */}
			<button
				type="button"
				onClick={openDialog}
				aria-label={`Ampliar vista previa de ${domain}`}
				className="group relative w-full h-full flex items-center justify-center overflow-hidden select-none cursor-pointer text-left focus:outline-none"
				style={{
					background: "var(--mfe-surface-stage, radial-gradient(circle at 50% 45%, #242424 0%, #101010 100%))",
					color: "var(--mfe-fg, #ffffff)",
				}}
			>
				<div className="w-full h-full flex items-center justify-center">
					{renderStage(baseDevice, false)}
				</div>
			</button>

			{/* Top Layer native <dialog>: aquí dentro viven Abrir web + selector Desktop/Mobile/Ambos */}
			<dialog
				ref={dialogRef}
				onClick={(e) => {
					if (e.target === dialogRef.current) closeDialog();
				}}
				className="m-auto w-[min(94vw,1040px)] h-[min(90vh,760px)] rounded-[22px] p-0 border backdrop:bg-black/75 backdrop:backdrop-blur-sm overflow-hidden"
				style={{
					background: "var(--mfe-surface, #111216)",
					color: "var(--mfe-fg, #ffffff)",
					borderColor: "var(--mfe-border, rgba(255,255,255,0.15))",
				}}
			>
				<div className="w-full h-full flex flex-col">
					<div
						className="h-13 px-4 flex items-center justify-between gap-3 border-b shrink-0"
						style={{
							background: "var(--mfe-surface, #111216)",
							borderColor: "var(--mfe-border, rgba(255,255,255,0.1))",
						}}
					>
						<div className="flex items-center gap-2 min-w-0">
							<span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
							<span className="text-xs font-mono font-semibold truncate">{targetUrl}</span>
						</div>

						<div className="flex items-center gap-2 shrink-0">
							<div
								className="inline-flex items-center p-0.5 rounded-full border"
								style={{
									background: "var(--mfe-surface-subtle, rgba(255,255,255,0.1))",
									borderColor: "var(--mfe-border, rgba(255,255,255,0.1))",
								}}
							>
								<button
									type="button"
									onClick={() => setModalDevice("both")}
									className="inline-flex items-center gap-1 h-7 px-2.5 rounded-full text-[11px] font-semibold cursor-pointer transition-colors"
									style={
										modalDevice === "both"
											? {
													background: "var(--mfe-btn-bg, #ffffff)",
													color: "var(--mfe-btn-fg, #000000)",
												}
											: { color: "var(--mfe-fg-muted, rgba(255,255,255,0.75))" }
									}
								>
									<Layers className="w-3 h-3" />
									<span>Ambos</span>
								</button>
								<button
									type="button"
									onClick={() => setModalDevice("desktop")}
									className="inline-flex items-center gap-1 h-7 px-2.5 rounded-full text-[11px] font-semibold cursor-pointer transition-colors"
									style={
										modalDevice === "desktop"
											? {
													background: "var(--mfe-btn-bg, #ffffff)",
													color: "var(--mfe-btn-fg, #000000)",
												}
											: { color: "var(--mfe-fg-muted, rgba(255,255,255,0.75))" }
									}
								>
									<Monitor className="w-3 h-3" />
									<span>Desktop</span>
								</button>
								<button
									type="button"
									onClick={() => setModalDevice("mobile")}
									className="inline-flex items-center gap-1 h-7 px-2.5 rounded-full text-[11px] font-semibold cursor-pointer transition-colors"
									style={
										modalDevice === "mobile"
											? {
													background: "var(--mfe-btn-bg, #ffffff)",
													color: "var(--mfe-btn-fg, #000000)",
												}
											: { color: "var(--mfe-fg-muted, rgba(255,255,255,0.75))" }
									}
								>
									<Smartphone className="w-3 h-3" />
									<span>Mobile</span>
								</button>
							</div>

							<a
								href={targetUrl}
								target="_blank"
								rel="noopener noreferrer"
								className="inline-flex items-center gap-1.5 h-8 px-3.5 rounded-full text-xs font-bold hover:opacity-90 transition-opacity"
								style={{
									background: "var(--mfe-btn-bg, #ffffff)",
									color: "var(--mfe-btn-fg, #000000)",
								}}
							>
								<span>Abrir web</span>
								<ExternalLink className="w-3.5 h-3.5" />
							</a>

							<button
								type="button"
								onClick={closeDialog}
								aria-label="Cerrar"
								className="w-8 h-8 rounded-full flex items-center justify-center cursor-pointer transition-opacity hover:opacity-80"
								style={{
									background: "var(--mfe-surface-subtle, rgba(255,255,255,0.1))",
									color: "var(--mfe-fg, #ffffff)",
								}}
							>
								<X className="w-4 h-4" />
							</button>
						</div>
					</div>

					<div
						className="flex-1 min-h-0 flex items-center justify-center"
						style={{
							background: "var(--mfe-surface-stage, radial-gradient(circle at 50% 45%, #242424 0%, #101010 100%))",
						}}
					>
						{renderStage(modalDevice, true)}
					</div>
				</div>
			</dialog>
		</>
	);
}
