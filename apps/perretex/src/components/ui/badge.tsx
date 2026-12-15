import { cva, type VariantProps } from "class-variance-authority";
import type * as React from "react";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
	"inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition-colors",
	{
		variants: {
			variant: {
				default: "bg-neutral-900 text-white",
				secondary: "bg-neutral-100 text-neutral-800 border border-neutral-200/80",
				glass:
					"bg-black/55 text-white backdrop-blur-md border border-white/15 shadow-sm",
				brand: "bg-orange-500/15 text-orange-700 border border-orange-500/25",
			},
		},
		defaultVariants: {
			variant: "default",
		},
	},
);

export interface BadgeProps
	extends React.HTMLAttributes<HTMLSpanElement>,
		VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
	return (
		<span className={cn(badgeVariants({ variant }), className)} {...props} />
	);
}
