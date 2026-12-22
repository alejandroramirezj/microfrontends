import { ChevronLeft, ChevronRight, RefreshCw } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

export interface DogData {
	id: string;
	name: string;
	breed: string;
	ageLabel: string;
	image: string;
	images?: string[];
	zone?: string;
}

export interface PerretexWidgetProps {
	apiBaseUrl?: string;
	embedded?: boolean;
	className?: string;
	breed?: string;
	size?: string;
	age?: string;
	minAge?: string;
	maxAge?: string;
	zone?: string;
	lang?: string;
}

function preloadImage(src: string): Promise<void> {
	return new Promise((resolve) => {
		if (!src) return resolve();
		const img = new Image();
		img.onload = () => resolve();
		img.onerror = () => resolve();
		img.src = src;
	});
}

function resolveRandomEndpoint(apiBaseUrl?: string): string {
	if (apiBaseUrl) {
		return `${apiBaseUrl.replace(/\/$/, "")}/api/random`;
	}
	const base = window.location.pathname.endsWith("/")
		? window.location.pathname
		: `${window.location.pathname}/`;
	return `${base}api/random`;
}

export function PerretexWidget({
	apiBaseUrl,
	embedded = false,
	className,
	breed,
	size,
	age,
	minAge,
	maxAge,
	zone,
	lang,
}: PerretexWidgetProps) {
	const isEn = Boolean(lang?.toLowerCase().startsWith("en"));
	const [dog, setDog] = useState<DogData | null>(null);
	const [photoIndex, setPhotoIndex] = useState(0);
	const [loading, setLoading] = useState(true);
	const [switching, setSwitching] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const currentIdRef = useRef<string | null>(null);

	const fetchDog = useCallback(
		async (isInitial = false) => {
			if (isInitial) {
				setLoading(true);
			} else {
				setSwitching(true);
			}
			setError(null);

			try {
				const endpoint = resolveRandomEndpoint(apiBaseUrl);
				const params = new URLSearchParams({ t: String(Date.now()) });
				if (breed) params.set("breed", breed);
				if (size) params.set("size", size);
				if (age) params.set("age", age);
				if (minAge) params.set("min-age", minAge);
				if (maxAge) params.set("max-age", maxAge);
				if (zone) params.set("zone", zone);
				if (currentIdRef.current) params.set("exclude", currentIdRef.current);

				const res = await fetch(`${endpoint}?${params.toString()}`, {
					cache: "no-store",
				});
				if (!res.ok) {
					const errBody = (await res.json().catch(() => ({}))) as {
						error?: string;
					};
					throw new Error(errBody.error || `HTTP ${res.status}`);
				}
				const next = (await res.json()) as DogData;

				await preloadImage(next.image);
				currentIdRef.current = next.id;
				setDog(next);
				setPhotoIndex(0);

				// Preload secondary photos in the background for instant switching
				if (next.images && next.images.length > 1) {
					for (const extra of next.images.slice(1)) {
						void preloadImage(extra);
					}
				}
			} catch (err) {
				setError(
					err instanceof Error
						? err.message
						: isEn
							? "Could not load another dog."
							: "No se pudo cargar otro perro.",
				);
			} finally {
				setLoading(false);
				setSwitching(false);
			}
		},
		[apiBaseUrl, breed, size, age, minAge, maxAge, zone],
	);

	useEffect(() => {
		void fetchDog(true);
	}, [fetchDog]);

	if (loading && !dog) {
		return (
			<div
				className={cn(
					"relative flex h-full w-full flex-col justify-end overflow-hidden bg-[#1a1a1a] p-5",
					embedded ? "rounded-none" : "min-h-[440px] rounded-[20px]",
					className,
				)}
			>
				<div className="flex items-end justify-between gap-4">
					<div className="space-y-2">
						<div className="h-5 w-28 animate-pulse rounded bg-white/10" />
						<div className="h-3.5 w-40 animate-pulse rounded bg-white/10" />
					</div>
					<div className="h-9 w-20 animate-pulse rounded-full bg-white/15" />
				</div>
			</div>
		);
	}

	const photos =
		dog?.images && dog.images.length > 0
			? dog.images
			: dog?.image
				? [dog.image]
				: [];
	const hasGallery = photos.length > 1;
	const activePhoto = photos[photoIndex] ?? dog?.image ?? "";
	const localizedAge = isEn && dog?.ageLabel
		? dog.ageLabel
				.replace(/\baños\b/gi, "yrs")
				.replace(/\baño\b/gi, "yr")
				.replace(/\bmeses\b/gi, "mos")
				.replace(/\bmes\b/gi, "mo")
		: dog?.ageLabel;
	const metaParts = [dog?.breed, localizedAge].filter(Boolean);

	function prevPhoto() {
		if (!hasGallery) return;
		setPhotoIndex((i) => (i - 1 + photos.length) % photos.length);
	}

	function nextPhoto() {
		if (!hasGallery) return;
		setPhotoIndex((i) => (i + 1) % photos.length);
	}

	return (
		<article
			className={cn(
				"group relative flex flex-1 flex-col overflow-hidden bg-[#1a1a1a] text-white select-none",
				embedded
					? "rounded-none"
					: "aspect-[4/5] max-w-[380px] rounded-[20px] border border-white/10",
				className,
			)}
			style={embedded ? { width: "100%", height: "100%" } : undefined}
		>
			{activePhoto && (
				<img
					src={activePhoto}
					alt={`Foto ${photoIndex + 1} de ${dog?.name}, ${dog?.breed}`}
					className={cn(
						"absolute inset-0 h-full w-full object-cover transition-all duration-300 ease-out",
						switching
							? "scale-[1.03] opacity-70 blur-[1px]"
							: "scale-100 opacity-100",
					)}
				/>
			)}

			{/* Top subtle scrim + Instagram Stories segmented bars (only when dog has >1 photo) */}
			{hasGallery && (
				<>
					<div
						className="pointer-events-none absolute inset-x-0 top-0 h-16"
						style={{
							background:
								"linear-gradient(to bottom, rgba(0,0,0,0.45) 0%, rgba(0,0,0,0) 100%)",
						}}
					/>
					<div className="relative z-20 flex items-center gap-1.5 px-4 pt-3.5">
						{photos.map((url, idx) => (
							<button
								key={`${url}-${idx}`}
								type="button"
								onClick={() => setPhotoIndex(idx)}
								aria-label={`Ver foto ${idx + 1} de ${photos.length}`}
								className="group/bar flex-1 cursor-pointer py-1.5"
							>
								<span
									className={cn(
										"block h-[2.5px] w-full rounded-full transition-all duration-200",
										idx === photoIndex
											? "bg-white"
											: "bg-white/35 group-hover/bar:bg-white/65",
									)}
								/>
							</button>
						))}
					</div>

					{/* Tap zones (left/right halves) + subtle hover arrows */}
					<button
						type="button"
						onClick={prevPhoto}
						aria-label="Foto anterior"
						className="absolute inset-y-12 left-0 z-10 flex w-1/3 cursor-pointer items-center justify-start pl-3 text-white opacity-0 transition-opacity duration-200 group-hover:opacity-100 focus-visible:opacity-100"
					>
						<span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-black/50 backdrop-blur-md">
							<ChevronLeft className="h-4 w-4" />
						</span>
					</button>
					<button
						type="button"
						onClick={nextPhoto}
						aria-label="Foto siguiente"
						className="absolute inset-y-12 right-0 z-10 flex w-1/3 cursor-pointer items-center justify-end pr-3 text-white opacity-0 transition-opacity duration-200 group-hover:opacity-100 focus-visible:opacity-100"
					>
						<span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-black/50 backdrop-blur-md">
							<ChevronRight className="h-4 w-4" />
						</span>
					</button>
				</>
			)}

			<div
				className="pointer-events-none absolute inset-x-0 bottom-0 h-44"
				style={{
					background:
						"linear-gradient(to top, rgba(0,0,0,0.88) 0%, rgba(0,0,0,0.52) 48%, rgba(0,0,0,0) 100%)",
				}}
			/>

			<div className="relative z-20 mt-auto flex items-end justify-between gap-3 p-5">
				<div
					className="min-w-0 space-y-0.5"
					style={{ textShadow: "0 1px 10px rgba(0,0,0,0.55)" }}
				>
					<h2 className="truncate text-lg font-semibold tracking-[-0.3px] text-white leading-tight">
						{dog?.name}
					</h2>
					<p className="truncate text-[13px] font-normal text-white/75">
						{metaParts.join(" · ")}
					</p>
					{error && (
						<p className="pt-1 text-[11px] text-red-300">{error}</p>
					)}
				</div>

				<button
					type="button"
					disabled={switching}
					onClick={() => void fetchDog(false)}
					aria-label={isEn ? "Show another dog" : "Ver otro perro"}
					className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-full bg-white px-3.5 text-xs font-medium text-black transition-opacity duration-150 hover:opacity-90 active:scale-[0.97] disabled:cursor-wait disabled:opacity-70"
				>
					<RefreshCw
						className={cn(
							"h-3.5 w-3.5 text-black/75 transition-transform duration-300",
							switching && "animate-spin",
						)}
					/>
					<span>{switching ? "..." : isEn ? "Next" : "Otro"}</span>
				</button>
			</div>
		</article>
	);
}
