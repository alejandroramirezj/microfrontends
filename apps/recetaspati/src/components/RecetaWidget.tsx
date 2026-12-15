import { RefreshCw } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

export interface RecipeData {
	id: string;
	slug: string;
	title: string;
	category: string;
	timeLabel: string | null;
	servings: number | null;
	imagePath: string;
	recipeUrl: string;
}

export interface RecetaWidgetProps {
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

function resolveBase(apiBaseUrl?: string): string {
	if (apiBaseUrl) {
		return apiBaseUrl.replace(/\/$/, "");
	}
	return window.location.pathname.replace(/\/$/, "");
}

function resolveImageUrl(imagePath: string, apiBaseUrl?: string): string {
	if (!imagePath) return "";
	if (imagePath.startsWith("http")) return imagePath;
	const base = resolveBase(apiBaseUrl);
	return `${base}/${imagePath.replace(/^\/+/, "")}`;
}

export function RecetaWidget({
	apiBaseUrl,
	embedded = false,
	className,
}: RecetaWidgetProps) {
	const [recipe, setRecipe] = useState<RecipeData | null>(null);
	const [imageSrc, setImageSrc] = useState("");
	const [loading, setLoading] = useState(true);
	const [switching, setSwitching] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const currentIdRef = useRef<string | null>(null);

	const fetchRecipe = useCallback(
		async (isInitial = false) => {
			if (isInitial) {
				setLoading(true);
			} else {
				setSwitching(true);
			}
			setError(null);

			try {
				const base = resolveBase(apiBaseUrl);
				const params = new URLSearchParams({ t: String(Date.now()) });
				if (currentIdRef.current) {
					params.set("exclude", currentIdRef.current);
				}

				const res = await fetch(`${base}/api/random?${params.toString()}`, {
					cache: "no-store",
				});
				if (!res.ok) throw new Error(`HTTP ${res.status}`);
				const data = (await res.json()) as RecipeData;
				const nextImg = resolveImageUrl(data.imagePath, apiBaseUrl);

				await preloadImage(nextImg);
				currentIdRef.current = data.id;
				setRecipe(data);
				setImageSrc(nextImg);
			} catch {
				setError("No se pudo cargar otra receta.");
			} finally {
				setLoading(false);
				setSwitching(false);
			}
		},
		[apiBaseUrl],
	);

	useEffect(() => {
		void fetchRecipe(true);
	}, [fetchRecipe]);

	if (loading && !recipe) {
		return (
			<div
				className={cn(
					"relative flex h-full w-full flex-col justify-end overflow-hidden bg-[#1a1a1a] p-5",
					embedded ? "rounded-none" : "aspect-[4/5] max-w-[380px] rounded-[20px]",
					className,
				)}
				style={embedded ? { width: "100%", height: "100%" } : undefined}
			>
				<div className="flex items-end justify-between gap-4">
					<div className="space-y-2">
						<div className="h-5 w-36 animate-pulse rounded bg-white/10" />
						<div className="h-3.5 w-24 animate-pulse rounded bg-white/10" />
					</div>
					<div className="h-9 w-20 animate-pulse rounded-full bg-white/15" />
				</div>
			</div>
		);
	}

	const metaParts = [recipe?.category, recipe?.timeLabel].filter(Boolean);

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
			{imageSrc && (
				<img
					src={imageSrc}
					alt={recipe?.title ?? "Receta de Pati"}
					className={cn(
						"absolute inset-0 h-full w-full object-cover transition-all duration-500 ease-out",
						switching
							? "scale-[1.03] opacity-70 blur-[1px]"
							: "scale-100 opacity-100",
					)}
				/>
			)}

			<div
				className="pointer-events-none absolute inset-x-0 bottom-0 h-48"
				style={{
					background:
						"linear-gradient(to top, rgba(0,0,0,0.90) 0%, rgba(0,0,0,0.54) 50%, rgba(0,0,0,0) 100%)",
				}}
			/>

			<div className="relative mt-auto flex items-end justify-between gap-3 p-5">
				<div
					className="min-w-0 space-y-1"
					style={{ textShadow: "0 1px 10px rgba(0,0,0,0.55)" }}
				>
					<a
						href={recipe?.recipeUrl}
						target="_blank"
						rel="noopener noreferrer"
						className="line-clamp-2 block text-[17px] font-semibold tracking-[-0.3px] text-white leading-snug hover:underline decoration-white/50 underline-offset-2"
					>
						{recipe?.title}
					</a>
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
					onClick={() => void fetchRecipe(false)}
					aria-label="Ver otra receta"
					className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-full bg-white px-3.5 text-xs font-medium text-black transition-opacity duration-150 hover:opacity-90 active:scale-[0.97] disabled:cursor-wait disabled:opacity-70"
				>
					<RefreshCw
						className={cn(
							"h-3.5 w-3.5 text-black/75 transition-transform duration-300",
							switching && "animate-spin",
						)}
					/>
					<span>{switching ? "..." : "Otra"}</span>
				</button>
			</div>
		</article>
	);
}
