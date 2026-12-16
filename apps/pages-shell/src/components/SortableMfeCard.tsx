import { MfeWidget } from "@microfrontends/embed/react";
import { GripHorizontal } from "lucide-react";
import { useState } from "react";
import type { MfeParams } from "@/components/EmbedCodeCard";
import { GalleryCard } from "@/components/ui/bento-card";
import { cn } from "@/lib/utils";
import type { MicrofrontendItem } from "@/registry/microfrontends";

export interface SortableMfeCardProps {
	item: MicrofrontendItem;
	baseUrl: string;
	params?: MfeParams;
	theme: "dark" | "light";
	isDragging: boolean;
	isDragOver: boolean;
	onDragStart: (id: string) => void;
	onDragOver: (id: string) => void;
	onDrop: (targetId: string) => void;
	onDragEnd: () => void;
}

export function SortableMfeCard({
	item,
	baseUrl,
	params,
	theme,
	isDragging,
	isDragOver,
	onDragStart,
	onDragOver,
	onDrop,
	onDragEnd,
}: SortableMfeCardProps) {
	// Enable native HTML5 drag ONLY when grabbed by the top handle so internal 3D/chart drags never conflict
	const [handleArmed, setHandleArmed] = useState(false);
	const isLight = theme === "light";

	return (
		<div
			draggable={handleArmed}
			onDragStart={(e) => {
				if (!handleArmed) {
					e.preventDefault();
					return;
				}
				e.dataTransfer.effectAllowed = "move";
				e.dataTransfer.setData("text/plain", item.id);
				onDragStart(item.id);
			}}
			onDragOver={(e) => {
				e.preventDefault();
				e.dataTransfer.dropEffect = "move";
				onDragOver(item.id);
			}}
			onDrop={(e) => {
				e.preventDefault();
				onDrop(item.id);
				setHandleArmed(false);
			}}
			onDragEnd={() => {
				setHandleArmed(false);
				onDragEnd();
			}}
			className={cn(
				"group/drag relative rounded-[20px] transition-all duration-200",
				isDragging && "scale-[0.97] opacity-45",
				isDragOver &&
					!isDragging &&
					(isLight
						? "ring-2 ring-zinc-900/70 ring-offset-2 ring-offset-[#f4f4f5]"
						: "ring-2 ring-white/75 ring-offset-2 ring-offset-black"),
			)}
		>
			<GalleryCard className={item.aspectClass}>
				<div className="absolute inset-0">
					<MfeWidget name={item.mfeName} baseUrl={baseUrl} params={params} />
				</div>
			</GalleryCard>

			{/* Minimal top-center drag handle — appears smoothly on hover */}
			<button
				type="button"
				onPointerDown={() => setHandleArmed(true)}
				onPointerUp={() => setHandleArmed(false)}
				onMouseLeave={() => {
					if (!isDragging) setHandleArmed(false);
				}}
				aria-label={`Arrastrar para reordenar ${item.title}`}
				title="Arrastra para reordenar"
				className={cn(
					"absolute top-2.5 left-1/2 z-40 inline-flex h-6 -translate-x-1/2 cursor-grab items-center justify-center rounded-full px-2.5 opacity-0 backdrop-blur-md transition-opacity duration-150 group-hover/drag:opacity-100 focus-visible:opacity-100 active:cursor-grabbing",
					isDragging && "opacity-100",
					isLight
						? "bg-white/85 text-zinc-700 shadow-xs ring-1 ring-black/10 hover:bg-white hover:text-zinc-950"
						: "bg-black/65 text-white/75 ring-1 ring-white/15 hover:bg-black/85 hover:text-white",
				)}
			>
				<GripHorizontal className="h-3.5 w-3.5" />
			</button>
		</div>
	);
}
