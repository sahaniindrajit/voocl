import { ClockCounterClockwiseIcon, GaugeIcon, type Icon, TextAaIcon } from "@phosphor-icons/react";
import type { ReactNode } from "react";
import { card, groupLabel } from "@/components/page";
import { Tooltip } from "@/components/ui/tooltip";
import type { Totals } from "@/hooks/use-usage";
import { savedLabel } from "@/lib/format";

/** Below this, the speed says little yet: 5 dictations or 100 words. */
const enough = { dictations: 5, words: 100 };

/**
 * The last 7 days' words, the speed and the typing time saved, each on a line
 * with its icon. Usage has the chart. With little to go on, the speed is an
 * em dash in pencil, and its name says why when pointed at or focused, so the
 * card is as tall in every state.
 */
export function HomeStats({ week, className = "" }: { week: Totals; className?: string }) {
  const speed = week.dictations >= enough.dictations || week.words >= enough.words;
  return (
    <section
      aria-label="Last 7 days"
      className={`${card} flex flex-col px-5 pt-4.5 pb-4 ${className}`}
    >
      <h2 className={groupLabel}>Last 7 days</h2>
      <dl className="mt-1.5 flex flex-1 flex-col justify-around divide-y divide-rule">
        <Figure icon={TextAaIcon} name="Words">
          {week.words.toLocaleString()}
        </Figure>
        <Figure
          icon={GaugeIcon}
          name="Words per minute"
          note={speed ? undefined : "After a few more dictations"}
        >
          {speed ? (
            week.wordsPerMinute.toString()
          ) : (
            <>
              <span aria-hidden="true" className="text-pencil">
                —
              </span>
              <span className="sr-only">Not yet</span>
            </>
          )}
        </Figure>
        <Figure icon={ClockCounterClockwiseIcon} name="Time saved">
          {week.savedSeconds < 1 ? "–" : savedLabel(week.savedSeconds)}
        </Figure>
      </dl>
    </section>
  );
}

type FigureProps = {
  icon: Icon;
  name: string;
  children: ReactNode;
  /** On the name, when pointed at or focused, such as why the number isn't there yet. */
  note?: string;
};

/** A figure on a line: what it counts with its icon, and the number on the right. */
function Figure({ icon: Icon, name, children, note }: FigureProps) {
  return (
    <div className="flex items-center justify-between gap-3 py-2.5">
      <dt className="flex min-w-0 items-center gap-2 text-sm text-pencil">
        <Icon className="size-4 shrink-0 text-leaf" weight="bold" aria-hidden="true" />
        {note === undefined ? (
          name
        ) : (
          <>
            <Tooltip label={note}>
              <span tabIndex={0} className="rounded-xs">
                {name}
              </span>
            </Tooltip>
            <span className="sr-only">: {note}</span>
          </>
        )}
      </dt>
      <dd className="type-display text-lg whitespace-nowrap tabular-nums">{children}</dd>
    </div>
  );
}
