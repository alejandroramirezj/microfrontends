import type {
	HTMLAttributes,
	TableHTMLAttributes,
	TdHTMLAttributes,
	ThHTMLAttributes,
} from "react";
import { cn } from "../../lib/utils";

export function Table({
	className,
	...props
}: TableHTMLAttributes<HTMLTableElement>) {
	return (
		<div className="relative w-full overflow-x-auto">
			<table
				className={cn("w-full caption-bottom text-sm border-collapse", className)}
				{...props}
			/>
		</div>
	);
}

export function TableHeader({
	className,
	...props
}: HTMLAttributes<HTMLTableSectionElement>) {
	return (
		<thead
			className={cn("[&_tr]:border-b [&_tr]:border-slate-200", className)}
			{...props}
		/>
	);
}

export function TableBody({
	className,
	...props
}: HTMLAttributes<HTMLTableSectionElement>) {
	return (
		<tbody
			className={cn("[&_tr:last-child]:border-0", className)}
			{...props}
		/>
	);
}

export function TableRow({
	className,
	...props
}: HTMLAttributes<HTMLTableRowElement>) {
	return (
		<tr
			className={cn(
				"border-b border-slate-100 transition-colors hover:bg-slate-50/80 data-[state=selected]:bg-blue-50/50",
				className,
			)}
			{...props}
		/>
	);
}

export function TableHead({
	className,
	...props
}: ThHTMLAttributes<HTMLTableCellElement>) {
	return (
		<th
			className={cn(
				"h-9 px-3 text-left align-middle text-[11px] font-medium tracking-wide text-slate-500 [&:has([role=checkbox])]:pr-0",
				className,
			)}
			{...props}
		/>
	);
}

export function TableCell({
	className,
	...props
}: TdHTMLAttributes<HTMLTableCellElement>) {
	return (
		<td
			className={cn("px-3 py-2.5 align-middle", className)}
			{...props}
		/>
	);
}
