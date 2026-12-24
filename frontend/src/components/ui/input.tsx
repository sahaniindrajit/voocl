import { cn } from "cn";
import type * as React from "react";

/** What text fields look like: 32 px tall in one line, like selects and buttons in a panel. */
const fieldStyle =
  "w-full min-w-0 rounded-md border border-field bg-paper px-3 py-[5px] text-md text-ink outline-none transition-[border-color,box-shadow] select-text placeholder:text-pencil hover:border-pencil focus:border-accent focus:shadow-[0_0_0_3px_color-mix(in_oklab,var(--accent)_14%,transparent)] disabled:border-line disabled:text-pencil aria-invalid:border-live aria-invalid:focus:shadow-[0_0_0_1px_var(--live),0_0_0_4px_color-mix(in_oklab,var(--live)_16%,transparent)]";

function Input({ className, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      data-slot="input"
      className={cn(fieldStyle, "h-8 [&::-webkit-search-cancel-button]:hidden", className)}
      {...props}
    />
  );
}

export { fieldStyle, Input };
