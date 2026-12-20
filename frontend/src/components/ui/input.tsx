import { cn } from "cn";
import type * as React from "react";

/** What text fields look like: a ruled line to write on. */
const fieldStyle =
  "w-full min-w-0 border-b border-line bg-transparent py-1.5 text-base text-ink outline-none select-text placeholder:text-pencil hover:border-ink focus:border-leaf focus:shadow-[0_1px_0_var(--leaf)] disabled:opacity-50 aria-invalid:border-live";

function Input({ className, ...props }: React.ComponentProps<"input">) {
  return <input data-slot="input" className={cn(fieldStyle, "h-9 [&::-webkit-search-cancel-button]:hidden", className)} {...props} />;
}

export { fieldStyle, Input };
