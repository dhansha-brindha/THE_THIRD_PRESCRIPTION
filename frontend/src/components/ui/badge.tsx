import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-md border px-2.5 py-0.5 text-xs font-semibold leading-4 whitespace-nowrap",
  {
    variants: {
      variant: {
        neutral: "border-[#DAD4C6] bg-[#F4EFE4] text-[#434E5E]",
        forest: "border-[#C7D6C8] bg-[#E5EDE6] text-[#1B4332]",
        teal: "border-[#B5DFE1] bg-[#E0F4F5] text-[#004F52]",
        blush: "border-[#E6C8C5] bg-[#F7EAE8] text-[#6E3B39]",
        high: "border-[#F3B7B2] bg-[#FFDAD6] text-[#93000A]",
        moderate: "border-[#F2CFA4] bg-[#FFE8CC] text-[#6B3400]",
        verified: "border-[#B7DFBF] bg-[#E6F4EA] text-[#0D4E20]",
        navy: "border-[#0F2342] bg-[#0F2342] text-white",
      },
    },
    defaultVariants: {
      variant: "neutral",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}
