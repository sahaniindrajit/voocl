import type { ReactNode } from "react";
import type { Totals } from "@/hooks/use-usage";
import { count, shortDuration } from "@/lib/format";

/** The typing speed Voocl compares with, in words a minute. */
const typing = 40;

/** This week's words, speed and the typing time saved, as a quiet strip. */
export function HomeStats({ week }: { week: Totals }) {
  const faster = week.wordsPerMinute / typing;
  return (
    <dl className="mb-9 grid grid-cols-3 gap-6 border-y border-rule py-4">
      <Figure name="words this week" context={count(week.dictations, "dictation")}>
        {week.words.toLocaleString()}
      </Figure>
      <Figure
        name="words per minute"
        context={faster >= 1.1 ? `${faster.toFixed(1)}× your typing speed` : undefined}
      >
        {week.wordsPerMinute.toString()}
      </Figure>
      <Figure name="saved this week" context={`compared with typing at ${String(typing)} wpm`}>
        {week.savedSeconds < 1 ? "–" : shortDuration(week.savedSeconds)}
      </Figure>
    </dl>
  );
}

type FigureProps = { name: string; context?: string; children: ReactNode };

/** A figure: the number, what it counts, and a line that puts it in context. */
function Figure({ name, context, children }: FigureProps) {
  return (
    <div className="flex flex-col">
      <dt className="order-2 mt-1.5 text-sm text-pencil">{name}</dt>
      <dd className="order-1 text-lg font-semibold tracking-[-0.015em] tabular-nums">{children}</dd>
      {context !== undefined && <dd className="order-3 text-xs text-pencil">{context}</dd>}
    </div>
  );
}
