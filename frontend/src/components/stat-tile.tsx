import type { Icon } from "@phosphor-icons/react";
import type { ReactNode } from "react";
import { card } from "@/components/page";

type StatTileProps = {
  icon: Icon;
  name: string;
  children: ReactNode;
  /** Under the figure, what puts it in proportion. */
  note?: ReactNode;
};

/** A figure in a tile of its own, inside a dl: its name with an icon, the number and a note. */
export function StatTile({ icon: Icon, name, children, note }: StatTileProps) {
  return (
    <div className={`${card} flex flex-col px-4.5 pt-4 pb-3.5`}>
      <dt className="flex items-center gap-2 text-sm font-medium text-pencil">
        <Icon className="size-4.5 shrink-0 text-leaf" weight="duotone" aria-hidden="true" />
        {name}
      </dt>
      <dd className="mt-auto pt-3">
        <span className="block type-display text-figure leading-8 whitespace-nowrap tabular-nums">
          {children}
        </span>
        <span className="mt-0.5 block min-h-5 text-sm text-pencil">{note}</span>
      </dd>
    </div>
  );
}
