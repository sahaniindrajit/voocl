import { cn } from "cn";
import type { ReactNode } from "react";

type RowActionsProps = {
  children: ReactNode;
  className?: string;
  /** Always there, for the row that leads a page. */
  shown?: boolean;
};

/**
 * A row's actions, in a place of their own at its right edge, so they never
 * lie over its text. They show while the row is pointed at or reached with the
 * keyboard, and always where nothing can be pointed at.
 */
export function RowActions({ children, className, shown = false }: RowActionsProps) {
  return (
    <div
      className={cn(
        "flex shrink-0 items-center *:transition-[opacity,color,background-color]",
        !shown && "*:opacity-0",
        "group-hover:*:opacity-100! group-has-focus-visible:*:opacity-100! has-[[data-state=open]]:*:opacity-100! [@media(hover:none)]:*:opacity-100!",
        className,
      )}
    >
      {children}
    </div>
  );
}
