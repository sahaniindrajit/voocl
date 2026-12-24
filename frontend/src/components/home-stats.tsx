import type { ReactNode } from "react";
import { groupLabel } from "@/components/page";
import type { Totals } from "@/hooks/use-usage";
import { shortDuration } from "@/lib/format";

/** The last 7 days' words, the speed and the typing time saved. Usage has the chart. */
export function HomeStats({ week }: { week: Totals }) {
  return (
    <StatsCard title="Last 7 days" className="mb-10">
      <Figure name="Words">{week.words.toLocaleString()}</Figure>
      <Figure name="Words per minute">{week.wordsPerMinute.toString()}</Figure>
      <Figure name="Time saved">
        {week.savedSeconds < 1 ? "–" : shortDuration(week.savedSeconds)}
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

/** A figure: the number, 24 px display type, and what it counts under it. The three in a card look alike. */
export function Figure({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col">
      <dt className="order-2 mt-0.5 text-sm text-pencil">{name}</dt>
      <dd className="order-1 text-figure type-display tabular-nums">{children}</dd>
    </div>
  );
}
