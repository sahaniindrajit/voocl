import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "cn";
import type * as React from "react";

const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 rounded-md whitespace-nowrap transition-[color,background-color,border-color,box-shadow,opacity] disabled:pointer-events-none disabled:opacity-45 [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        /** The main action: one per view. */
        default:
          "h-9 bg-leaf px-4 font-semibold text-on-leaf shadow-lift hover:bg-[color-mix(in_oklch,var(--leaf),black_10%)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-leaf/35",
        outline:
          "h-9 border border-line bg-paper px-3.5 font-medium shadow-lift hover:border-control hover:bg-wash",
        ghost: "h-8 px-2.5 text-sm font-medium text-pencil hover:bg-wash hover:text-ink",
        icon: "size-8 text-pencil hover:bg-wash hover:text-ink",
        /** Opens a page somewhere else, such as a website. */
        link: "-mx-1 h-7 rounded-sm px-1 text-sm font-medium text-link underline-offset-4 hover:underline",
      },
      size: {
        default: "",
        lg: "h-11 px-6 text-base",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  },
);

type ButtonProps = React.ComponentProps<"button"> & VariantProps<typeof buttonVariants>;

function Button({ className, variant, size, type = "button", ...props }: ButtonProps) {
  return (
    <button
      data-slot="button"
      type={type}
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  );
}

export { Button, buttonVariants };
