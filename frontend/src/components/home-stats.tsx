import type { ReactNode } from "react";
import { groupLabel } from "@/components/page";
import { Tooltip } from "@/components/ui/tooltip";
import type { Totals } from "@/hooks/use-usage";
import { savedLabel } from "@/lib/format";

/** Below this, the speed says little yet: 5 dictations or 100 words. */
const enough = { dictations: 5, words: 100 };

/**
 * The last 7 days' words, the speed and the typing time saved. Usage has the
 * chart. With little to go on, the speed is an em dash in pencil, at the
 * figures' size, and its name says why when pointed at or focused, so the
 * card is as tall in every state.
 */
export function HomeStats({ week }: { week: Totals }) {
  const speed = week.dictations >= enough.dictations || week.words >= enough.words;
  return (
    <StatsCard title="Last 7 days" className="mb-10">
      <Figure name="Words">{week.words.toLocaleString()}</Figure>
      <Figure name="Words per minute" note={speed ? undefined : "After a few more dictations"}>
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
      <Figure name="Time saved">
        {week.savedSeconds < 1 ? "–" : savedLabel(week.savedSeconds)}
      </Figure>
    </StatsCard>
  );
}

type StatsCardProps = {
  /** What the figures cover, such as "Last 7 days", in a row of its own over them. */
  title: string;
  /** Three Figures. */
  children: ReactNode;
  className?: string;
};

/** Three figures side by side in a card, 1 px rules between them: on Home and on Usage. */
export function StatsCard({ title, children, className = "" }: StatsCardProps) {
  return (
    <section
      aria-label={title}
      className={`rounded-lg border border-outline bg-paper p-5 shadow-card ${className}`}
    >
      <h2 className={`mb-4 ${groupLabel}`}>{title}</h2>
      <Figures>{children}</Figures>
    </section>
  );
}

/** Three figures side by side, 1 px rules between them. */
export function Figures({ children }: { children: ReactNode }) {
  return (
    <dl className="grid grid-cols-3 divide-x divide-rule [&>*]:px-5 [&>*:first-child]:pl-0 [&>*:last-child]:pr-0">
      {children}
    </dl>
  );
}

type FigureProps = {
  name: string;
  children: ReactNode;
  /** On the name, when pointed at or focused, such as why the number isn't there yet. */
  note?: string;
};

/**
 * A figure: the number, 24 px display type, and what it counts under it. A
 * note shows as a tooltip on the name, which takes focus for it, never as a
 * line of its own, so the three in a card look alike and are as tall in
 * every state.
 */
export function Figure({ name, children, note }: FigureProps) {
  return (
    <div className="flex min-w-0 flex-col">
      <dt className="order-2 mt-0.5 text-sm text-pencil">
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
      <dd className="order-1 text-figure type-display tabular-nums">{children}</dd>
    </div>
  );
}
