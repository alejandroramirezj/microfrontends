import { RefreshCw } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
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

	const metaParts = [dog?.breed, dog?.ageLabel].filter(Boolean);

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

			<div
				className="pointer-events-none absolute inset-x-0 bottom-0 h-44"
				style={{
					background:
						"linear-gradient(to top, rgba(0,0,0,0.88) 0%, rgba(0,0,0,0.52) 48%, rgba(0,0,0,0) 100%)",
				}}
			/>

			<div className="relative mt-auto flex items-end justify-between gap-3 p-5">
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
					aria-label="Ver otro perro"
					className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-full bg-white px-3.5 text-xs font-medium text-black transition-opacity duration-150 hover:opacity-90 active:scale-[0.97] disabled:cursor-wait disabled:opacity-70"
				>
					<RefreshCw
						className={cn(
							"h-3.5 w-3.5 text-black/75 transition-transform duration-300",
							switching && "animate-spin",
						)}
					/>
					<span>{switching ? "..." : "Otro"}</span>
				</button>
			</div>
		</article>
	);
}
