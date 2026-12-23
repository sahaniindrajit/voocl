import { cn } from "cn";
import type * as React from "react";

/** What text fields look like. */
const fieldStyle =
  "w-full min-w-0 rounded-md border border-field bg-paper px-3 py-1.5 text-base text-ink outline-none transition-[border-color,box-shadow] select-text placeholder:text-pencil hover:border-control focus:border-leaf focus:shadow-[0_0_0_1px_var(--leaf)] disabled:opacity-50 aria-invalid:border-live aria-invalid:focus:shadow-[0_0_0_1px_var(--live)]";

function Input({ className, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      data-slot="input"
      className={cn(fieldStyle, "h-9 [&::-webkit-search-cancel-button]:hidden", className)}
      {...props}
    />
  );
}

export { fieldStyle, Input };
