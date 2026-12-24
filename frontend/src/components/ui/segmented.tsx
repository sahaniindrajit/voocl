import { cn } from "cn";
import { Tabs as TabsPrimitive } from "radix-ui";
import type * as React from "react";

const Tabs = TabsPrimitive.Root;

/** What a tab shows. It isn't a stop for the keyboard: the controls in it are. */
function TabsContent(props: React.ComponentProps<typeof TabsPrimitive.Content>) {
  return <TabsPrimitive.Content {...props} tabIndex={-1} />;
}

/** A segmented control: a few choices side by side on a quiet track, such as a period. */
function TabsList({ className, ...props }: React.ComponentProps<typeof TabsPrimitive.List>) {
  return (
    <TabsPrimitive.List
      data-slot="tabs-list"
      className={cn(
        "inline-flex h-9 max-w-full [scrollbar-width:none] items-center gap-0.5 overflow-x-auto rounded-float bg-fill-soft p-[3px]",
        className,
      )}
      {...props}
    />
  );
}

/** What a choice of a segmented control looks like, also where it isn't a tab. */
export const segment =
  "inline-flex h-[30px] shrink-0 flex-col items-center justify-center rounded-md px-3 text-sm font-medium whitespace-nowrap text-pencil transition-[color,background-color,box-shadow] after:invisible after:h-0 after:overflow-hidden after:font-medium after:content-[attr(data-text)] hover:text-ink active:bg-fill focus-visible:outline-offset-[1px]";

/** The chosen one: on the paper, in dark a step lighter than its track. */
export const segmentOn =
  "bg-paper text-ink shadow-[0_1px_2px_rgb(0_0_0/0.08),0_0_0_1px_rgb(0_0_0/0.04)] dark:bg-white/[0.13] dark:shadow-none";

/**
 * A choice in a segmented control. Each is as wide as its label in semibold,
 * so choosing never moves the others.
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
        segment,
        "data-[state=active]:bg-paper data-[state=active]:data-[state=active]:text-ink data-[state=active]:shadow-[0_1px_2px_rgb(0_0_0/0.08),0_0_0_1px_rgb(0_0_0/0.04)] dark:data-[state=active]:bg-white/[0.13] dark:data-[state=active]:shadow-none",
        className,
      )}
      {...props}
    >
      {children}
    </TabsPrimitive.Trigger>
  );
}

export { Tabs, TabsContent, TabsList, TabsTrigger };
