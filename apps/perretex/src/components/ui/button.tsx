import { cva, type VariantProps } from "class-variance-authority";
import type * as React from "react";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
	"inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-2xl text-sm font-semibold transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500/60 disabled:pointer-events-none disabled:opacity-60 cursor-pointer active:scale-[0.98]",
	{
		variants: {
			variant: {
				default:
					"bg-neutral-950 text-white shadow-sm hover:bg-neutral-800",
				brand:
					"bg-gradient-to-r from-orange-500 via-orange-600 to-amber-500 text-white shadow-lg shadow-orange-500/25 hover:shadow-orange-500/40 hover:brightness-105",
				glass:
					"bg-white/15 text-white backdrop-blur-md border border-white/25 hover:bg-white/25",
				outline:
					"border border-neutral-200 bg-white text-neutral-900 hover:bg-neutral-50",
			},
			size: {
				default: "h-11 px-4 py-2",
				sm: "h-9 rounded-xl px-3 text-xs",
				lg: "h-12 rounded-2xl px-5 text-sm",
			},
		},
		defaultVariants: {
			variant: "default",
			size: "default",
		},
	},
);

export interface ButtonProps
	extends React.ButtonHTMLAttributes<HTMLButtonElement>,
		VariantProps<typeof buttonVariants> {}

export function Button({ className, variant, size, ...props }: ButtonProps) {
	return (
		<button
			className={cn(buttonVariants({ variant, size, className }))}
			{...props}
		/>
	);
}
