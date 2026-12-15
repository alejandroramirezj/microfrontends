import type * as React from "react";
import { cn } from "@/lib/utils";

export function Card({
	className,
	...props
}: React.HTMLAttributes<HTMLDivElement>) {
	return (
		<div
			className={cn(
				"rounded-3xl border border-neutral-200/80 bg-white text-neutral-950 shadow-sm",
				className,
			)}
			{...props}
		/>
	);
}

export function Skeleton({
	className,
	...props
}: React.HTMLAttributes<HTMLDivElement>) {
	return (
		<div
			className={cn("animate-pulse rounded-2xl bg-neutral-200/80", className)}
			{...props}
		/>
	);
}
