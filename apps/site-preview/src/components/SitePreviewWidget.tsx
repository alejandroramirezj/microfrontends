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
	domain,
	size = "card",
	className = "",
}: {
	src: string;
	domain: string;
	size?: "card" | "both" | "modal";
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

	const outerRadius =
		size === "modal"
			? "rounded-[44px] p-[9px]"
			: size === "both"
				? "rounded-[22px] p-[4px]"
				: "rounded-[34px] p-[7px]";

	const innerRadius =
		size === "modal"
			? "rounded-[35px]"
			: size === "both"
				? "rounded-[18px]"
				: "rounded-[27px]";

	const barHeight =
		size === "modal" ? "h-[28px]" : size === "both" ? "h-[14px]" : "h-[22px]";

	const islandSize =
		size === "modal"
			? "w-[82px] h-[17px]"
			: size === "both"
				? "w-[34px] h-[8px]"
				: "w-[58px] h-[13px]";

	return (
		<div
			className={`relative aspect-[9/19.5] bg-[#0d0e12] border-[2px] border-[#323640] flex flex-col ${outerRadius} ${className}`}
			style={{
				boxShadow: "var(--mfe-shadow, 0 20px 50px rgba(0,0,0,0.45))",
			}}
		>
			{/* Subtle titanium side buttons */}
			{size !== "both" && (
				<>
					<span className="pointer-events-none absolute -left-[3.5px] top-[18%] w-[2.5px] h-[6%] rounded-l bg-[#3e434f]" />
					<span className="pointer-events-none absolute -left-[3.5px] top-[27%] w-[2.5px] h-[10%] rounded-l bg-[#3e434f]" />
					<span className="pointer-events-none absolute -right-[3.5px] top-[24%] w-[2.5px] h-[12%] rounded-r bg-[#3e434f]" />
				</>
			)}

			<div className={`relative w-full h-full bg-[#f8f6f1] flex flex-col overflow-hidden ${innerRadius}`}>
				{/* Dynamic Island Safe-Area Bar */}
				<div className={`shrink-0 w-full flex items-center justify-center bg-[#f8f6f1] ${barHeight}`}>
					<div className={`rounded-full bg-[#09090b] flex items-center justify-end pr-1 ${islandSize}`}>
						{size !== "both" && (
							<span className="w-[4px] h-[4px] rounded-full bg-[#1e293b]" />
						)}
					</div>
				</div>

				{/* Mobile Screenshot */}
				<div className="relative flex-1 w-full bg-[#111318] overflow-hidden">
					{!loaded && !error && (
						<div className="absolute inset-0 bg-zinc-200/70 animate-pulse" />
					)}
					{error ? (
						<div className="w-full h-full flex flex-col items-center justify-center p-2 text-center gap-1 text-[10px] text-zinc-400">
							<span className="font-semibold text-zinc-200 truncate max-w-full">{domain}</span>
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

				{/* Home indicator */}
				<div className="pointer-events-none absolute bottom-1 left-1/2 -translate-x-1/2 w-[34%] h-[3px] rounded-full bg-black/30" />
			</div>
		</div>
	);
}

function DesktopBrowserFrame({
	src,
	domain,
	compact = false,
	className = "",
}: {
	src: string;
	domain: string;
	compact?: boolean;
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
			className={`w-full rounded-[14px] overflow-hidden flex flex-col border ${className}`}
			style={{
				background: "var(--mfe-surface, #141414)",
				borderColor: "var(--mfe-border, rgba(255,255,255,0.14))",
				boxShadow: "var(--mfe-shadow, 0 14px 36px rgba(15,23,42,0.16))",
			}}
		>
			{/* Minimal Browser Topbar */}
			<div
				className={`${compact ? "h-6 px-2" : "h-7 px-3"} flex items-center justify-between gap-2 border-b shrink-0`}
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
					className="flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-mono font-semibold truncate max-w-[72%] border"
					style={{
						background: "var(--mfe-surface, #141414)",
						borderColor: "var(--mfe-border, rgba(255,255,255,0.1))",
						color: "var(--mfe-fg, #ffffff)",
					}}
				>
					<span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
					<span className="truncate">{domain}</span>
				</div>

				<span className="w-6 shrink-0" />
			</div>

			{/* Locked 16:10 Desktop Viewport (never crops left/right edges) */}
			<div
				className="relative w-full aspect-[16/10] overflow-hidden"
				style={{ background: "var(--mfe-surface-subtle, rgba(24,24,27,0.1))" }}
			>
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
						inModal ? "p-6" : "p-2"
					}`}
				>
					<PhoneMockup
						src={mobileSrc}
						domain={domain}
						size={inModal ? "modal" : "card"}
						className={inModal ? "h-[min(76vh,660px)]" : "h-full max-h-full max-w-full"}
					/>
				</div>
			);
		}

		if (mode === "both") {
			return (
				<div
					className={`w-full h-full flex items-center justify-center ${
						inModal ? "p-8" : "p-3"
					}`}
				>
					<div
						className={`relative w-full flex items-end ${
							inModal ? "max-w-[920px]" : "max-w-full"
						}`}
					>
						{/* Desktop window on the left (~84% width) */}
						<div className="w-[84%] pb-[3%]">
							<DesktopBrowserFrame
								src={desktopSrc}
								domain={domain}
								compact={!inModal}
							/>
						</div>
						{/* Overlapping iPhone mockup on the right (~25% width) */}
						<div className="absolute right-0 bottom-0 w-[25%] z-10">
							<PhoneMockup
								src={mobileSrc}
								domain={domain}
								size={inModal ? "card" : "both"}
								className="w-full"
							/>
						</div>
					</div>
				</div>
			);
		}

		// Desktop only
		return (
			<div
				className={`w-full h-full flex items-center justify-center ${
					inModal ? "p-6" : "p-2"
				}`}
			>
				<DesktopBrowserFrame
					src={desktopSrc}
					domain={domain}
					compact={!inModal}
					className={inModal ? "max-w-[900px]" : ""}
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
				className="group relative w-full h-full flex items-center justify-center overflow-hidden select-none cursor-pointer text-left transition-transform duration-200 focus:outline-none"
				style={{
					background: "var(--mfe-surface-stage, radial-gradient(circle at 50% 45%, #242424 0%, #101010 100%))",
					color: "var(--mfe-fg, #ffffff)",
				}}
			>
				<div className="w-full h-full flex items-center justify-center transition-transform duration-300 group-hover:scale-[1.015]">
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
