import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "cn";
import type * as React from "react";

const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-1.5 rounded-md whitespace-nowrap transition-[color,background-color,border-color,opacity] duration-150 disabled:cursor-not-allowed aria-disabled:cursor-not-allowed [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        /** The main action, one per view: the logo's forest green, in dark its mint. */
        default:
          "h-8 bg-leaf px-3.5 text-md font-semibold text-on-leaf enabled:not-aria-disabled:hover:bg-leaf-hover disabled:bg-wash disabled:text-pencil aria-disabled:bg-wash aria-disabled:text-pencil",
        /** A secondary action, such as on a settings row: a quiet fill, no outline. */
        outline:
          "h-8 bg-wash px-3 text-md font-medium text-ink enabled:hover:bg-[color-mix(in_oklab,var(--wash),var(--ink)_7%)] disabled:opacity-50",
        ghost:
          "h-8 px-2.5 text-md font-medium text-pencil enabled:hover:bg-ink/[0.06] enabled:hover:text-ink disabled:opacity-50",
        /** A quiet action in running text or under a column: its label sits on the edge. */
        text: "h-7 rounded-sm px-0 text-sm font-medium text-pencil underline-offset-4 enabled:hover:text-ink enabled:hover:underline disabled:opacity-50",
        /** A 32 px square with a 17 px icon; a fill on hover. */
        icon: "size-8 text-pencil enabled:hover:bg-ink/[0.07] enabled:hover:text-ink disabled:opacity-50 [&_svg]:size-[17px]",
        /** Opens a page somewhere else, such as a website. */
        link: "-mx-1 h-7 rounded-sm px-1 text-sm font-medium text-link underline-offset-4 hover:underline",
      },
      size: {
        default: "",
        sm: "h-8 px-3 text-md",
        /** The setup's bar and the welcome's button: 40 px, 15 px. */
        lg: "h-10 rounded-[11px] px-5 text-base",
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
