import { cn } from "cn";
import type { ReactNode } from "react";

/** Actions on a row: hidden until it's pointed at or reached with the keyboard. */
export const rowActions =
  "flex shrink-0 opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100 has-[[data-state=open]]:opacity-100";

/** A 32 px icon button inside an ActionPill. */
export const pillButton = "size-8 rounded-[6px]";

type ActionPillProps = {
  children: ReactNode;
  /** Shown even while the row isn't pointed at, such as while its menu is open. */
  shown?: boolean;
  className?: string;
};

/**
 * A row's actions grouped in a small raised pill: 32 px icon buttons on the
 * raised paper, a 1 px outline and an 8 px radius, hidden until the row is
 * pointed at or reached with the keyboard. The same in every list: centered
 * on the row, in room the row keeps for it, so it never covers the text.
 */
export function ActionPill({ children, shown = false, className }: ActionPillProps) {
  return (
    <div
      className={cn(
        rowActions,
        "items-center gap-0.5 rounded-md border border-line bg-raised p-0.5 shadow-lift",
        shown && "opacity-100",
        className,
      )}
    >
      {children}
    </div>
  );
}
