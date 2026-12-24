import { cn } from "cn";
import type { ReactNode } from "react";

type RowActionsProps = {
  children: ReactNode;
  className?: string;
};

/**
 * A row's actions, in a place of their own at its right edge, so they never
 * lie over its text. They're quiet until the row is pointed at or reached
 * with the keyboard; until then, one with data-extra doesn't show at all.
 */
export function RowActions({ children, className }: RowActionsProps) {
  return (
    <div
      className={cn(
        "flex shrink-0 items-center *:opacity-90 *:transition-[opacity,color,background-color]",
        "*:data-extra:opacity-0",
        "group-hover:*:opacity-100! group-has-focus-visible:*:opacity-100! has-[[data-state=open]]:*:opacity-100! [@media(hover:none)]:*:opacity-100!",
        className,
      )}
    >
      {children}
    </div>
  );
}
