import { cn } from "cn";
import { Tabs as TabsPrimitive } from "radix-ui";
import type * as React from "react";

const Tabs = TabsPrimitive.Root;
const TabsContent = TabsPrimitive.Content;

/** A segmented control: a few choices side by side on a quiet track. */
function TabsList({ className, ...props }: React.ComponentProps<typeof TabsPrimitive.List>) {
  return (
    <TabsPrimitive.List
      data-slot="tabs-list"
      className={cn("inline-flex h-9 items-center gap-0.5 rounded-md bg-wash p-0.5", className)}
      {...props}
    />
  );
}

function TabsTrigger({ className, ...props }: React.ComponentProps<typeof TabsPrimitive.Trigger>) {
  return (
    <TabsPrimitive.Trigger
      data-slot="tabs-trigger"
      className={cn(
        "h-8 rounded-[6px] px-3 text-sm font-medium text-pencil transition-[color,background-color,box-shadow] hover:text-ink focus-visible:outline-offset-0 data-[state=active]:bg-paper data-[state=active]:font-semibold data-[state=active]:text-ink data-[state=active]:shadow-sm data-[state=active]:shadow-black/8 dark:data-[state=active]:bg-[color-mix(in_oklch,var(--wash),white_7%)]",
        className,
      )}
      {...props}
    />
  );
}

export { Tabs, TabsContent, TabsList, TabsTrigger };
