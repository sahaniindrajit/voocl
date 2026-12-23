import { cn } from "cn";
import { Switch as SwitchPrimitive } from "radix-ui";
import type * as React from "react";

function Switch({ className, ...props }: React.ComponentProps<typeof SwitchPrimitive.Root>) {
  return (
    <SwitchPrimitive.Root
      data-slot="switch"
      className={cn(
        "inline-flex h-5.5 w-9.5 shrink-0 items-center rounded-full bg-track p-0.5 transition-colors data-[state=checked]:bg-leaf",
        className,
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb className="size-4.5 rounded-full bg-white shadow-[0_0_0_1px_var(--control),0_1px_2px_rgb(0_0_0/0.18)] transition-[translate,box-shadow] data-[state=checked]:translate-x-4 data-[state=checked]:shadow-[0_1px_2px_rgb(0_0_0/0.18)]" />
    </SwitchPrimitive.Root>
  );
}

export { Switch };
