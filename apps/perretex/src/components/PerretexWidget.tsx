import { Cake, MapPin, PawPrint, RefreshCw } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, Skeleton } from "@/components/ui/card";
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
				setError("No se pudo cargar otro perro. Prueba de nuevo.");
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
			<Card
				className={cn(
					"flex h-full min-h-[440px] w-full flex-col overflow-hidden border-neutral-200/80 bg-white p-3",
					className,
				)}
			>
				<Skeleton className="w-full flex-1 rounded-2xl" />
				<div className="mt-3 flex items-center justify-between gap-2">
					<Skeleton className="h-10 w-2/3 rounded-xl" />
					<Skeleton className="h-10 w-1/3 rounded-xl" />
				</div>
			</Card>
		);
	}

	return (
		<Card
			className={cn(
				"group relative flex h-full min-h-[440px] w-full flex-col overflow-hidden rounded-3xl border-neutral-200/80 bg-neutral-950 text-white shadow-sm",
				embedded ? "border-0 shadow-none" : "max-w-[420px] shadow-xl",
				className,
			)}
		>
			{/* Photo canvas */}
			<div className="relative flex-1 overflow-hidden bg-neutral-900">
				{dog?.image && (
					<img
						src={dog.image}
						alt={`Foto de ${dog.name}, ${dog.breed}`}
						className={cn(
							"h-full w-full object-cover transition-all duration-500 ease-out",
							switching
								? "scale-105 opacity-60 blur-[2px]"
								: "scale-100 opacity-100 group-hover:scale-[1.02]",
						)}
					/>
				)}

				{/* Soft editorial scrim */}
				<div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-neutral-950 via-neutral-950/35 to-black/15" />

				{/* Top badges */}
				<div className="absolute inset-x-4 top-4 flex items-center justify-between gap-2">
					<Badge variant="glass" className="tracking-wide uppercase text-[11px]">
						<PawPrint className="h-3.5 w-3.5 text-orange-400" />
						Perretex
					</Badge>
					{dog && (
						<Badge variant="glass">
							<Cake className="h-3.5 w-3.5 text-amber-300" />
							{dog.ageLabel}
						</Badge>
					)}
				</div>

				{/* Bottom info + integrated CTA */}
				<div className="absolute inset-x-4 bottom-4 flex flex-col gap-3">
					<div className="space-y-1">
						<h2 className="text-2xl font-extrabold tracking-tight text-white drop-shadow-sm sm:text-3xl">
							{dog?.name ?? "Perretex"}
						</h2>
						<div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-neutral-200">
							<span className="font-semibold text-orange-300">
								{dog?.breed ?? "—"}
							</span>
							{dog?.zone && (
								<span className="inline-flex items-center gap-1 text-xs text-neutral-300/90">
									<MapPin className="h-3 w-3" />
									{dog.zone}
								</span>
							)}
						</div>
					</div>

					{/* Info pills + super integrated CTA button */}
					<div className="flex items-center gap-2 rounded-2xl border border-white/15 bg-black/45 p-1.5 backdrop-blur-xl">
						<div className="flex min-w-0 flex-1 items-center gap-2 px-2.5">
							<div className="min-w-0">
								<div className="text-[10px] font-semibold uppercase tracking-wider text-neutral-400">
									Raza · Edad
								</div>
								<div className="truncate text-xs font-semibold text-white">
									{dog?.breed} · {dog?.ageLabel}
								</div>
							</div>
						</div>

						<Button
							type="button"
							variant="brand"
							size="sm"
							disabled={switching}
							onClick={() => void fetchDog(false)}
							className="h-10 shrink-0 rounded-xl px-4 text-xs font-bold"
						>
							<RefreshCw
								className={cn(
									"h-3.5 w-3.5 transition-transform duration-300",
									switching && "animate-spin",
								)}
							/>
							{switching ? "Buscando..." : "Otro perro"}
						</Button>
					</div>

					{error && (
						<p className="text-center text-xs font-medium text-red-300">
							{error}
						</p>
					)}
				</div>
			</div>
		</Card>
	);
}
