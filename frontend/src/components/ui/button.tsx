import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg text-sm font-semibold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00696D] disabled:pointer-events-none disabled:opacity-50 cursor-pointer min-h-10",
  {
    variants: {
      variant: {
        primary:
          "bg-[#1B4332] text-white hover:bg-[#143326] shadow-xs border border-[#1B4332]",
        secondary:
          "bg-[#00696D] text-white hover:bg-[#005457] shadow-xs border border-[#00696D]",
        navy: "bg-[#0F2342] text-white hover:bg-[#193561] shadow-xs border border-[#0F2342]",
        outline:
          "border border-[#DAD4C6] bg-[#FFFDF8] text-[#0F2342] hover:bg-[#F4EFE4] hover:border-[#C7D6C8]",
        sage: "bg-[#E5EDE6] text-[#1B4332] border border-[#C7D6C8] hover:bg-[#D7E4D9]",
        blush:
          "bg-[#F7EAE8] text-[#6E3B39] border border-[#E6C8C5] hover:bg-[#EFE0DD]",
        ghost: "text-[#0F2342] hover:bg-[#EDE6D8]/70",
        destructive:
          "bg-[#BA1A1A] text-white hover:bg-[#93000A] border border-[#BA1A1A]",
      },
      size: {
        sm: "h-9 px-3 text-xs min-h-9",
        default: "h-10 px-4 py-2",
        lg: "h-11 px-5 text-sm",
        icon: "h-10 w-10 p-0",
      },
    },
    defaultVariants: {
      variant: "primary",
      size: "default",
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, type = "button", ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp
        ref={ref}
        type={asChild ? undefined : type}
        className={cn(buttonVariants({ variant, size, className }))}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";

export { buttonVariants };
