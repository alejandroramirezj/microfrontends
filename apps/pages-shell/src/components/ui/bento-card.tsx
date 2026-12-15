import type * as React from "react";
import { cn } from "@/lib/utils";

export function BentoCard({
	className,
	...props
}: React.HTMLAttributes<HTMLDivElement>) {
	return (
		<div
			className={cn(
				"group relative flex flex-col overflow-hidden rounded-[28px] border border-neutral-200/80 bg-white shadow-[0_1px_2px_rgba(0,0,0,0.03)] transition-all duration-300 hover:border-neutral-300/90 hover:shadow-[0_18px_40px_-20px_rgba(0,0,0,0.14)]",
				className,
			)}
			{...props}
		/>
	);
}

export function Badge({
	className,
	...props
}: React.HTMLAttributes<HTMLSpanElement>) {
	return (
		<span
			className={cn(
				"inline-flex items-center gap-1.5 rounded-full border border-neutral-200 bg-neutral-100/80 px-3 py-1 text-xs font-semibold text-neutral-700",
				className,
			)}
			{...props}
		/>
	);
}
