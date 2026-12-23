import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "cn";
import type * as React from "react";

const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 rounded-md whitespace-nowrap transition-[color,background-color,border-color,box-shadow,opacity] disabled:cursor-not-allowed [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        /**
         * The main action: one per view. Disabled, it turns neutral (a quiet
         * fill, an outline and pencil text) and says why next to it.
         */
        default:
          "h-9 border border-transparent bg-leaf-solid px-4 font-semibold text-on-leaf shadow-lift enabled:hover:bg-[color-mix(in_oklab,var(--leaf-solid),black_12%)] disabled:border-line disabled:bg-wash disabled:text-pencil disabled:shadow-none",
        outline:
          "h-9 border border-edge bg-paper px-3.5 font-medium shadow-lift enabled:hover:border-control enabled:hover:bg-wash disabled:opacity-45",
        ghost:
          "h-8 px-2.5 text-sm font-medium text-pencil enabled:hover:bg-wash enabled:hover:text-ink disabled:opacity-45",
        /** A quiet action in running text or under a column: its label sits on the edge. */
        text: "h-7 rounded-sm px-0 text-sm font-medium text-pencil underline-offset-4 enabled:hover:text-ink enabled:hover:underline disabled:opacity-45",
        icon: "size-8 text-pencil enabled:hover:bg-wash enabled:hover:text-ink disabled:opacity-45",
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
