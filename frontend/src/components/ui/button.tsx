import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "cn";
import type * as React from "react";

const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 rounded-lg whitespace-nowrap transition-colors disabled:pointer-events-none disabled:opacity-45 [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "h-9 bg-leaf px-4 text-base font-semibold text-on-leaf hover:bg-leaf/88",
        outline:
          "h-9 border border-line bg-paper px-3.5 text-base font-medium hover:border-pencil/50 hover:bg-wash",
        ghost: "h-8 px-2.5 text-sm font-medium text-pencil hover:bg-wash hover:text-ink",
        icon: "size-8 text-pencil hover:bg-wash hover:text-ink",
        quiet: "rounded-sm text-sm font-medium text-leaf underline-offset-4 hover:underline",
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
