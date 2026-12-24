import { cn } from "cn";
import type * as React from "react";
import { fieldStyle } from "@/components/ui/input";

/** A text field that grows with its text. */
function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return (
    <textarea
      data-slot="textarea"
      rows={1}
      className={cn(
        fieldStyle,
        "block field-sizing-content max-h-60 min-h-8 resize-none",
        className,
      )}
      {...props}
    />
  );
}

export { Textarea };
