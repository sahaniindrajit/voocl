import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "cn";
import type * as React from "react";

const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-1.5 rounded-md whitespace-nowrap transition-[color,background-color,border-color,opacity,scale,filter] duration-150 enabled:active:scale-[0.98] disabled:cursor-not-allowed aria-disabled:cursor-not-allowed [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        /** The main action, one per view: the logo's forest green, in dark its mint. */
        default:
          "h-8 bg-leaf px-3.5 text-md font-semibold text-on-leaf enabled:not-aria-disabled:hover:bg-leaf-hover enabled:not-aria-disabled:active:brightness-90 disabled:bg-leaf-off disabled:text-leaf-off-ink aria-disabled:bg-leaf-off aria-disabled:text-leaf-off-ink",
        /** Deletes for good, in a dialog that asks first. */
        destructive:
          "h-8 bg-live px-3.5 text-md font-semibold text-on-live enabled:hover:bg-live-hover enabled:active:brightness-90",
        /** A secondary action, such as on a settings row: a quiet fill, no outline. */
        secondary:
          "h-8 bg-fill px-3 text-md font-medium text-ink enabled:hover:bg-fill-hover enabled:active:bg-fill-press disabled:opacity-50",
        ghost:
          "h-8 px-2.5 text-md font-medium text-pencil enabled:hover:bg-fill-soft enabled:hover:text-ink enabled:active:bg-fill disabled:opacity-50",
        /** A quiet action in running text or under a column: its label sits on the edge. */
        text: "h-7 rounded-sm px-0 text-sm font-medium text-pencil underline-offset-4 enabled:hover:text-ink enabled:hover:underline disabled:opacity-50",
        /** A 32 px square with a 17 px icon; a fill on hover. */
        icon: "size-8 text-pencil enabled:hover:bg-fill enabled:hover:text-ink enabled:active:bg-fill-hover disabled:opacity-50 [&_svg]:size-[17px]",
        /** Opens a page somewhere else, such as a website. */
        link: "-mx-1 h-7 rounded-sm px-1 text-sm font-medium text-link underline-offset-4 hover:underline",
      },
      size: {
        /** 32 px, on rows. */
        sm: "",
        /** 36 px, next to a page's title and in forms, as tall as their fields. */
        md: "h-9",
        /** 40 px, on the setup's bar. */
        lg: "h-10 rounded-float px-5 text-base",
        /** 48 px, the welcome's. */
        xl: "h-12 rounded-float px-6 text-base",
      },
    },
    defaultVariants: { variant: "default", size: "sm" },
  },
);

type ButtonProps = React.ComponentProps<"button"> & VariantProps<typeof buttonVariants>;

function Button({ className, variant, size, type = "button", ...props }: ButtonProps) {
  return (
    <button
      data-slot="button"
      data-variant={variant ?? "default"}
      type={type}
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  );
}

export { Button, buttonVariants };
