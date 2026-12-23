import type { ReactNode } from "react";
import type { Totals } from "@/hooks/use-usage";
import { shortDuration } from "@/lib/format";

/** This week's words, speed and the typing time saved: a card of three figures. */
export function HomeStats({ week }: { week: Totals }) {
  return (
    <section aria-labelledby="home-week" className="mb-10 rounded-lg border border-rule p-5 pt-4">
      <h2 id="home-week" className="mb-1 text-right text-sm font-medium text-pencil">
        This week
      </h2>
      <dl className="grid grid-cols-3 divide-x divide-rule">
        <Figure name="Words" large>
          {week.words.toLocaleString()}
        </Figure>
        <Figure name="Words per minute" large className="pl-6">
          {week.wordsPerMinute.toString()}
        </Figure>
        <Figure name="Time saved" large className="pl-6">
          {week.savedSeconds < 1 ? "–" : shortDuration(week.savedSeconds)}
        </Figure>
      </dl>
    </section>
  );
}

type FigureProps = {
  name: string;
  children: ReactNode;
  /** 28 px instead of 24, for the figures on Home. */
  large?: boolean;
  className?: string;
};

/** A figure: the number, and what it counts under it. */
export function Figure({ name, children, large = false, className = "" }: FigureProps) {
  return (
    <div className={`flex flex-col ${className}`}>
      <dt className="order-2 mt-0.5 text-sm text-pencil">{name}</dt>
      <dd
        className={`order-1 font-semibold tracking-[-0.02em] tabular-nums ${large ? "text-xl" : "text-figure"}`}
      >
        {children}
      </dd>
    </div>
  );
}
