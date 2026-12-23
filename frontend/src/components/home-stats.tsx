import type { ReactNode } from "react";
import type { Totals } from "@/hooks/use-usage";
import { shortDuration } from "@/lib/format";

/** This week's words, speed and the typing time saved, as three equal figures. */
export function HomeStats({ week }: { week: Totals }) {
  return (
    <dl className="mb-10 grid grid-cols-3 rounded-lg bg-wash py-5">
      <Figure name="words this week">{week.words.toLocaleString()}</Figure>
      <Figure name="words per minute">{week.wordsPerMinute.toString()}</Figure>
      <Figure name="saved this week">
        {week.savedSeconds < 1 ? "–" : shortDuration(week.savedSeconds)}
      </Figure>
    </dl>
  );
}

/** A figure: the number, then what it counts. Used on Home and Usage. */
export function Figure({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div className="flex flex-col-reverse border-rule px-6 not-first:border-l">
      <dt className="text-sm text-pencil">{name}</dt>
      <dd className="text-xl font-semibold tracking-[-0.02em] tabular-nums">{children}</dd>
    </div>
  );
}
