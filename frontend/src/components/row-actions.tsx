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

const pill = "flex items-center gap-0.5 rounded-md border border-line bg-raised p-0.5 shadow-lift";

/**
 * A row's actions grouped in a small raised pill: 32 px icon buttons on the
 * raised paper, a 1 px outline and an 8 px radius, hidden until the row is
 * pointed at or reached with the keyboard. The same in every list: at rest
 * the row's text has all of its width; shown, the pill lies over the right
 * edge of the row, centered on it, on the row's hover fill, which the text
 * fades into over 48 px and which is solid for the 16 px before the pill, so
 * no letter touches it. Place it in a positioned box as tall as the row's
 * text; className sets its right edge.
 */
export function ActionPill({ children, shown = false, className }: ActionPillProps) {
  return (
    <div
      className={cn(
        rowActions,
        "pointer-events-none absolute inset-y-0 right-0 items-center bg-[linear-gradient(to_right,transparent,var(--row-hover)_3rem)] pl-16",
        shown && "opacity-100",
        className,
      )}
    >
      <div className={cn(pill, "pointer-events-auto")}>{children}</div>
    </div>
  );
}
