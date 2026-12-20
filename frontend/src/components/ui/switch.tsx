import { cn } from "cn";
import { Switch as SwitchPrimitive } from "radix-ui";
import type * as React from "react";

function Switch({ className, ...props }: React.ComponentProps<typeof SwitchPrimitive.Root>) {
  return (
    <SwitchPrimitive.Root
      data-slot="switch"
      className={cn(
        "inline-flex h-5 w-9 shrink-0 items-center rounded-full border border-line p-0.5 transition-colors hover:border-ink data-[state=checked]:border-leaf data-[state=checked]:bg-leaf",
        className,
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb className="size-3.5 rounded-full bg-pencil transition-transform data-[state=checked]:translate-x-4 data-[state=checked]:bg-paper" />
    </SwitchPrimitive.Root>
  );
}

export { Switch };
