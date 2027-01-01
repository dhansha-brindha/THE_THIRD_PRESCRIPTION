import * as React from "react";
import { cn } from "@/lib/utils";

export const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(({ className, type = "text", ...props }, ref) => (
  <input
    ref={ref}
    type={type}
    className={cn(
      "flex min-h-11 w-full rounded-lg border border-[#C8C2B4] bg-[#FFFDF8] px-3.5 py-2 text-base sm:text-sm text-[#0F2342] placeholder:text-[#647080] transition-colors file:border-0 file:bg-transparent file:text-sm file:font-medium focus-visible:border-[#00696D] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#00696D] disabled:cursor-not-allowed disabled:opacity-50 aria-[invalid=true]:border-[#BA1A1A]",
      className
    )}
    {...props}
  />
));
Input.displayName = "Input";

export const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(({ className, ...props }, ref) => (
  <textarea
    ref={ref}
    className={cn(
      "flex min-h-[112px] w-full rounded-lg border border-[#C8C2B4] bg-[#FFFDF8] px-3.5 py-2.5 text-base sm:text-sm text-[#0F2342] placeholder:text-[#647080] transition-colors focus-visible:border-[#00696D] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#00696D] disabled:cursor-not-allowed disabled:opacity-50 aria-[invalid=true]:border-[#BA1A1A]",
      className
    )}
    {...props}
  />
));
Textarea.displayName = "Textarea";

export const Label = React.forwardRef<
  HTMLLabelElement,
  React.LabelHTMLAttributes<HTMLLabelElement>
>(({ className, ...props }, ref) => (
  <label
    ref={ref}
    className={cn(
      "inline-block text-sm font-semibold leading-5 text-[#0F2342]",
      className
    )}
    {...props}
  />
));
Label.displayName = "Label";
