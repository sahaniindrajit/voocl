import { cn } from "cn";
import { Switch as SwitchPrimitive } from "radix-ui";
import type * as React from "react";

function Switch({ className, ...props }: React.ComponentProps<typeof SwitchPrimitive.Root>) {
  return (
    <SwitchPrimitive.Root
      data-slot="switch"
      className={cn(
        "group/switch inline-flex h-6 w-10.5 shrink-0 items-center rounded-full bg-control p-[3px] transition-colors duration-200 disabled:cursor-not-allowed disabled:opacity-50 data-[state=checked]:bg-leaf",
        className,
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb className="size-4.5 rounded-full bg-white shadow-[0_1px_2px_rgb(0_0_0/0.2)] transition-[translate,width,background-color] duration-200 group-enabled/switch:group-active/switch:w-[21px] data-[state=checked]:translate-x-4.5 group-enabled/switch:group-active/switch:data-[state=checked]:translate-x-[15px] dark:bg-ink dark:data-[state=checked]:bg-on-leaf" />
    </SwitchPrimitive.Root>
  );
}

export { Switch };
