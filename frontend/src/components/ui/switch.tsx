import { cn } from "cn";
import { Switch as SwitchPrimitive } from "radix-ui";
import type * as React from "react";

function Switch({ className, ...props }: React.ComponentProps<typeof SwitchPrimitive.Root>) {
  return (
    <SwitchPrimitive.Root
      data-slot="switch"
      className={cn(
        "inline-flex h-5.5 w-9.5 shrink-0 items-center rounded-full bg-track p-0.5 shadow-[inset_0_0_0_1px_var(--field)] transition-[background-color,box-shadow] data-[state=checked]:bg-leaf data-[state=checked]:shadow-none disabled:cursor-not-allowed disabled:shadow-[inset_0_0_0_1px_var(--line)] disabled:data-[state=checked]:bg-[color-mix(in_oklab,var(--leaf)_40%,var(--paper))]",
        className,
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb className="size-4.5 rounded-full bg-knob shadow-[0_1px_2px_rgb(0_0_0/0.18)] transition-[translate,background-color] data-[state=checked]:translate-x-4 data-[state=checked]:bg-white" />
    </SwitchPrimitive.Root>
  );
}

export { Switch };
