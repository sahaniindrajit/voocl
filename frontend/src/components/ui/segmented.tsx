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
      className={cn("inline-flex h-9 items-center gap-0.5 rounded-md bg-wash p-[3px]", className)}
      {...props}
    />
  );
}

/**
 * A choice in a segmented control. The chosen one is on the paper with a
 * 1 px outline (in light `line` and a faint shadow, in dark white at 14%), its
 * label semibold; each is as wide as its label in semibold, so choosing never moves
 * the others.
 */
function TabsTrigger({
  className,
  children,
  ...props
}: React.ComponentProps<typeof TabsPrimitive.Trigger>) {
  return (
    <TabsPrimitive.Trigger
      data-slot="tabs-trigger"
      data-text={typeof children === "string" ? children : undefined}
      className={cn(
        "inline-flex h-[30px] flex-col items-center justify-center rounded-[5px] px-3 text-sm font-medium text-pencil transition-[color,background-color,box-shadow] after:invisible after:h-0 after:overflow-hidden after:font-semibold after:content-[attr(data-text)] hover:text-ink focus-visible:outline-offset-[1px] data-[state=active]:bg-paper data-[state=active]:font-semibold data-[state=active]:text-ink data-[state=active]:shadow-[inset_0_0_0_1px_var(--line),0_1px_2px_rgb(0_0_0/0.06)] dark:data-[state=active]:bg-[oklch(0.34_0.007_265)] dark:data-[state=active]:shadow-[inset_0_0_0_1px_rgb(255_255_255/0.14)]",
        className,
      )}
      {...props}
    >
      {children}
    </TabsPrimitive.Trigger>
  );
}

export { Tabs, TabsContent, TabsList, TabsTrigger };
