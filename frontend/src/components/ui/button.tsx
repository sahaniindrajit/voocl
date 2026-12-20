import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "cn";
import type * as React from "react";

const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center rounded-md whitespace-nowrap disabled:opacity-50",
  {
    variants: {
      variant: {
        default: "h-9 bg-ink px-3.5 text-base font-medium text-paper hover:bg-ink/85",
        outline: "h-9 border border-line px-3.5 text-base font-medium hover:bg-wash",
        quiet: "text-sm text-leaf underline-offset-4 hover:underline",
      },
    },
    defaultVariants: { variant: "default" },
  },
);

type ButtonProps = React.ComponentProps<"button"> & VariantProps<typeof buttonVariants>;

function Button({ className, variant, type = "button", ...props }: ButtonProps) {
  return (
    <button
      data-slot="button"
      type={type}
      className={cn(buttonVariants({ variant }), className)}
      {...props}
    />
  );
}

export { Button, buttonVariants };
