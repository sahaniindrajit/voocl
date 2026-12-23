import type { ReactNode } from "react";
import type { Totals } from "@/hooks/use-usage";
import { shortDuration } from "@/lib/format";

/** This week's words, speed and the typing time saved: one label, three figures. */
export function HomeStats({ week }: { week: Totals }) {
  return (
    <section aria-labelledby="home-week" className="mb-10 border-y border-rule py-4">
      <h2 id="home-week" className="text-sm font-medium text-pencil">
        This week
      </h2>
      <dl className="mt-2 grid grid-cols-3 gap-6">
        <Figure name="Words">{week.words.toLocaleString()}</Figure>
        <Figure name="Words per minute">{week.wordsPerMinute.toString()}</Figure>
        <Figure name="Time saved">
          {week.savedSeconds < 1 ? "–" : shortDuration(week.savedSeconds)}
        </Figure>
      </dl>
    </section>
  );
}

/** A figure: the number, and what it counts under it. */
export function Figure({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div className="flex flex-col">
      <dt className="order-2 mt-0.5 text-sm text-pencil">{name}</dt>
      <dd className="order-1 text-figure font-semibold tracking-[-0.015em] tabular-nums">
        {children}
      </dd>
    </div>
  );
}
