import { MfeWidget } from "@microfrontends/embed/react";
import { GripHorizontal } from "lucide-react";
import { useState } from "react";
import type { MfeParams } from "@/components/EmbedCodeCard";
import { GalleryCard } from "@/components/ui/bento-card";
import { cn } from "@/lib/utils";
import type { MicrofrontendItem } from "@/registry/microfrontends";

export type DropPosition = "before" | "after";

export interface SortableMfeCardProps {
	item: MicrofrontendItem;
	baseUrl: string;
	params?: MfeParams;
	theme: "dark" | "light";
	lang?: "es" | "en";
	isDragging: boolean;
	dropPosition: DropPosition | null;
	onDragStart: (id: string) => void;
	onDragOverCard: (id: string, position: DropPosition) => void;
	onDropOnCard: (targetId: string, position: DropPosition) => void;
	onDragEnd: () => void;
}

export function SortableMfeCard({
	item,
	baseUrl,
	params,
	theme,
	lang = "es",
	isDragging,
	dropPosition,
	onDragStart,
	onDragOverCard,
	onDropOnCard,
	onDragEnd,
}: SortableMfeCardProps) {
	// Arm native HTML5 drag only from the top handle so internal 3D/chart/game interactions never conflict
	const [handleArmed, setHandleArmed] = useState(false);
	const isLight = theme === "light";

	function computePosition(e: React.DragEvent<HTMLDivElement>): DropPosition {
		const rect = e.currentTarget.getBoundingClientRect();
		return e.clientY - rect.top < rect.height / 2 ? "before" : "after";
	}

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
				e.stopPropagation();
				e.dataTransfer.dropEffect = "move";
				onDragOverCard(item.id, computePosition(e));
			}}
			onDrop={(e) => {
				e.preventDefault();
				e.stopPropagation();
				onDropOnCard(item.id, computePosition(e));
				setHandleArmed(false);
			}}
			onDragEnd={() => {
				setHandleArmed(false);
				onDragEnd();
			}}
			className={cn(
				"group/drag relative rounded-[20px] transition-all duration-200",
				isDragging && "scale-[0.97] opacity-40",
			)}
		>
			{/* Crisp masonry insertion line above */}
			{dropPosition === "before" && !isDragging && (
				<div
					className={cn(
						"pointer-events-none absolute -top-3 inset-x-2 z-50 h-1 rounded-full",
						isLight ? "bg-zinc-900" : "bg-white",
					)}
				/>
			)}

			<GalleryCard className={item.aspectClass}>
				<div className="absolute inset-0">
					<MfeWidget
						name={item.mfeName}
						baseUrl={baseUrl}
						params={
							item.defaultParams?.device
								? {
										...item.defaultParams,
										...params,
										device: item.defaultParams.device,
									}
								: { ...item.defaultParams, ...params }
						}
					/>
				</div>
			</GalleryCard>

			{/* Crisp masonry insertion line below */}
			{dropPosition === "after" && !isDragging && (
				<div
					className={cn(
						"pointer-events-none absolute -bottom-3 inset-x-2 z-50 h-1 rounded-full",
						isLight ? "bg-zinc-900" : "bg-white",
					)}
				/>
			)}

			{/* Minimal top-center drag handle — appears smoothly on hover */}
			<button
				type="button"
				onPointerDown={() => setHandleArmed(true)}
				onPointerUp={() => setHandleArmed(false)}
				onMouseLeave={() => {
					if (!isDragging) setHandleArmed(false);
				}}
				aria-label={
					lang === "en"
						? `Drag to move ${item.title}`
						: `Arrastrar para mover ${item.title}`
				}
				title={
					lang === "en"
						? "Drag to move to any column"
						: "Arrastra para mover a cualquier columna"
				}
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
