import { Tooltip as TooltipPrimitive } from "radix-ui";
import type { ReactNode } from "react";

type TooltipProps = {
  label: string;
  side?: "top" | "right";
  align?: "center" | "end";
  className?: string;
  children: ReactNode;
};

/** Shows label next to an icon button while it's pointed at or focused. */
export function Tooltip({
  label,
  side = "top",
  align = "center",
  className = "",
  children,
}: TooltipProps) {
  return (
    <TooltipPrimitive.Provider delayDuration={400} skipDelayDuration={200}>
      <TooltipPrimitive.Root>
        <TooltipPrimitive.Trigger
          asChild
          onFocus={(e) => {
            // Focus that moves by itself after a click, such as back from a menu, opens none.
            if (document.documentElement.dataset.input === "pointer") e.preventDefault();
          }}
        >
          {children}
        </TooltipPrimitive.Trigger>
        <TooltipPrimitive.Portal>
          <TooltipPrimitive.Content
            side={side}
            align={align}
            sideOffset={6}
            className={`z-50 rounded-sm bg-ink px-2 py-1 text-xs font-medium text-paper shadow-float select-none ${className}`}
          >
            {label}
          </TooltipPrimitive.Content>
        </TooltipPrimitive.Portal>
      </TooltipPrimitive.Root>
    </TooltipPrimitive.Provider>
  );
}
