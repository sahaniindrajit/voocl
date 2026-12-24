import { cn } from "cn";
import type { ReactNode } from "react";

/** Actions on a row that are only there while it's pointed at or reached with the keyboard. */
export const rowActions =
  "opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100 has-[[data-state=open]]:opacity-100 [@media(hover:none)]:opacity-100";

type RowActionsProps = {
  children: ReactNode;
  className?: string;
};

/**
 * A row's actions, in a place of their own at its right edge, so they never
 * lie over its text: quiet at rest, so it's plain that they're there, and in
 * full while the row is pointed at or reached with the keyboard.
 */
export function RowActions({ children, className }: RowActionsProps) {
  return (
    <div
      className={cn(
        "flex shrink-0 items-center opacity-45 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100 has-[[data-state=open]]:opacity-100",
        className,
      )}
    >
      {children}
    </div>
  );
}
