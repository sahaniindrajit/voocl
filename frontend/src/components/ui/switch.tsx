import { cn } from "cn";
import { Switch as SwitchPrimitive } from "radix-ui";
import type * as React from "react";

function Switch({ className, ...props }: React.ComponentProps<typeof SwitchPrimitive.Root>) {
  return (
    <SwitchPrimitive.Root
      data-slot="switch"
      className={cn(
        "group/switch inline-flex h-6 w-10.5 shrink-0 items-center rounded-full border-[1.5px] border-control p-[1.5px] transition-colors duration-200 disabled:cursor-not-allowed disabled:opacity-50 data-[state=checked]:border-accent data-[state=checked]:bg-accent",
        className,
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb className="size-4.5 rounded-full bg-control transition-[translate,width,background-color] duration-200 group-enabled/switch:group-active/switch:w-[21px] data-[state=checked]:translate-x-4.5 group-enabled/switch:group-active/switch:data-[state=checked]:translate-x-[15px] data-[state=checked]:bg-on-accent" />
    </SwitchPrimitive.Root>
  );
}

export { Switch };
