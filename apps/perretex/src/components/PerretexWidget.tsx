import { RefreshCw } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Skeleton } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export interface DogData {
	id: string;
	name: string;
	breed: string;
	ageLabel: string;
	image: string;
	zone?: string;
}

export interface PerretexWidgetProps {
	apiBaseUrl?: string;
	embedded?: boolean;
	className?: string;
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
}: PerretexWidgetProps) {
	const [dog, setDog] = useState<DogData | null>(null);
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
				let next: DogData | null = null;
				const endpoint = resolveRandomEndpoint(apiBaseUrl);

				for (let attempt = 0; attempt < 2; attempt++) {
					const res = await fetch(`${endpoint}?t=${Date.now()}`, {
						cache: "no-store",
					});
					if (!res.ok) throw new Error(`HTTP ${res.status}`);
					const data = (await res.json()) as DogData;
					next = data;
					if (!currentIdRef.current || data.id !== currentIdRef.current) break;
				}

				if (next) {
					await preloadImage(next.image);
					currentIdRef.current = next.id;
					setDog(next);
				}
			} catch {
				setError("No se pudo cargar otro perro.");
			} finally {
				setLoading(false);
				setSwitching(false);
			}
		},
		[apiBaseUrl],
	);

	useEffect(() => {
		void fetchDog(true);
	}, [fetchDog]);

	if (loading && !dog) {
		return (
			<div
				className={cn(
					"relative flex h-full min-h-[440px] w-full flex-col justify-end overflow-hidden rounded-[28px] bg-neutral-100 p-5",
					className,
				)}
			>
				<Skeleton className="absolute inset-0 rounded-none" />
				<div className="relative flex items-end justify-between gap-4">
					<div className="space-y-2">
						<Skeleton className="h-7 w-36 rounded-lg bg-neutral-300/80" />
						<Skeleton className="h-4 w-48 rounded-md bg-neutral-300/70" />
					</div>
					<Skeleton className="h-10 w-28 rounded-full bg-neutral-300/80" />
				</div>
			</div>
		);
	}

	const metaParts = [dog?.breed, dog?.ageLabel].filter(Boolean);

	return (
		<article
			className={cn(
				"group relative flex flex-1 h-full min-h-[440px] w-full flex-col overflow-hidden bg-neutral-900 text-white select-none",
				embedded ? "rounded-none" : "max-w-[420px] rounded-[28px] shadow-xl",
				className,
			)}
		>
			{/* Clean full-bleed photo */}
			{dog?.image && (
				<img
					src={dog.image}
					alt={`Foto de ${dog.name}, ${dog.breed}`}
					className={cn(
						"absolute inset-0 h-full w-full object-cover transition-all duration-500 ease-out",
						switching
							? "scale-[1.03] opacity-70 blur-[1px]"
							: "scale-100 opacity-100",
					)}
				/>
			)}

			{/* Subtle bottom-only editorial gradient so the photo breathes */}
			<div className="pointer-events-none absolute inset-x-0 bottom-0 h-44 bg-gradient-to-t from-black/80 via-black/35 to-transparent" />

			{/* Single clean footer row: Name + Breed · Age on left, crisp tactile button on right */}
			<div className="relative mt-auto flex items-end justify-between gap-4 p-5 sm:p-6">
				<div className="min-w-0 space-y-1">
					<h2 className="truncate text-2xl font-bold tracking-tight text-white sm:text-[26px] leading-tight">
						{dog?.name}
					</h2>
					<p className="truncate text-sm font-medium text-white/80">
						{metaParts.join(" · ")}
					</p>
					{error && (
						<p className="pt-1 text-xs font-medium text-red-300">{error}</p>
					)}
				</div>

				<button
					type="button"
					disabled={switching}
					onClick={() => void fetchDog(false)}
					aria-label="Ver otro perro"
					className="inline-flex h-10 shrink-0 cursor-pointer items-center gap-2 rounded-full bg-white px-4 text-[13px] font-semibold text-neutral-950 shadow-[0_8px_24px_rgba(0,0,0,0.28)] transition-all duration-200 hover:bg-neutral-100 hover:scale-[1.02] active:scale-[0.97] disabled:cursor-wait disabled:opacity-80"
				>
					<RefreshCw
						className={cn(
							"h-3.5 w-3.5 text-neutral-700 transition-transform duration-300",
							switching && "animate-spin",
						)}
					/>
					<span>{switching ? "Cargando" : "Otro"}</span>
				</button>
			</div>
		</article>
	);
}
