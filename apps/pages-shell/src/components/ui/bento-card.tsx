import type * as React from "react";
import { cn } from "@/lib/utils";

/**
 * Dann Petty-style gallery card (adapts cleanly to dark and light Hub modes):
 * - #1a1a1a (dark) / #ffffff (light) surface via --hub-card
 * - 20px border radius
 * - 1px overlay hairline border via --hub-border
 * - Zero box-shadow
 */
export function GalleryCard({
	className,
	...props
}: React.HTMLAttributes<HTMLDivElement>) {
	return (
		<div
			className={cn(
				"relative overflow-hidden rounded-[20px] bg-[var(--hub-card)] transition-colors duration-200 after:pointer-events-none after:absolute after:inset-0 after:z-30 after:rounded-[20px] after:border after:border-[var(--hub-border)]",
				className,
			)}
			{...props}
		/>
	);
}
