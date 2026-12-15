import type * as React from "react";
import { cn } from "@/lib/utils";

/**
 * Dann Petty-style dark gallery card:
 * - #1a1a1a surface
 * - 20px border radius
 * - 1px solid rgba(255,255,255,0.10) overlay hairline border (sits cleanly over full-bleed photos too)
 * - Zero box-shadow
 */
export function GalleryCard({
	className,
	...props
}: React.HTMLAttributes<HTMLDivElement>) {
	return (
		<div
			className={cn(
				"relative overflow-hidden rounded-[20px] bg-[#1a1a1a] after:pointer-events-none after:absolute after:inset-0 after:z-30 after:rounded-[20px] after:border after:border-white/10",
				className,
			)}
			{...props}
		/>
	);
}
