import { cn } from "cn";
import type * as React from "react";

/** What text fields look like. */
const fieldStyle =
  "w-full min-w-0 rounded-md border border-control bg-paper px-3 py-1.5 text-base text-ink outline-none transition-[border-color,box-shadow] select-text placeholder:text-pencil hover:border-pencil focus:border-leaf focus:ring-3 focus:ring-leaf/20 disabled:opacity-50 aria-invalid:border-live aria-invalid:ring-live/20";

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
