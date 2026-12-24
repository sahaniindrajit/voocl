import type { Icon } from "@phosphor-icons/react";
import type { ReactNode } from "react";
import { Tooltip } from "@/components/ui/tooltip";

type FigureProps = {
  icon: Icon;
  name: ReactNode;
  children: ReactNode;
  /** Under the name, what puts the figure in proportion. */
  note?: ReactNode;
  /** On the name, when pointed at or focused, such as why the number isn't there yet. */
  hint?: string;
  className?: string;
};

/** A figure on a line of a card, inside a dl: what it counts with its icon, and the number on the right. */
export function Figure({ icon: Icon, name, children, note, hint, className = "" }: FigureProps) {
  return (
    <div className={`flex items-center justify-between gap-3 ${className}`}>
      <dt className="flex min-w-0 items-center gap-2.5 text-sm text-pencil">
        <Icon
          className={`size-5 shrink-0 text-leaf ${note === undefined ? "" : "@max-4xl:hidden"}`}
          weight="duotone"
          aria-hidden="true"
        />
        <span className="min-w-0">
          {hint === undefined ? (
            <span className={note === undefined ? "" : "block text-md font-medium text-ink"}>
              {name}
            </span>
          ) : (
            <>
              <Tooltip label={hint}>
                <span tabIndex={0} className="rounded-xs">
                  {name}
                </span>
              </Tooltip>
              <span className="sr-only">: {hint}</span>
            </>
          )}
          {note !== undefined && <span className="block">{note}</span>}
        </span>
      </dt>
      <dd
        className={`type-display tracking-[-0.01em] whitespace-nowrap tabular-nums [word-spacing:0.06em] ${note === undefined ? "text-lg" : "text-figure @max-4xl:text-[1.375rem]"}`}
      >
        {children}
      </dd>
    </div>
  );
}
