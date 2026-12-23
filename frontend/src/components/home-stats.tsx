import type { ReactNode } from "react";
import type { Totals, UsageDay } from "@/hooks/use-usage";
import { count, shortDuration } from "@/lib/format";

/** This week's words, with a bar for each day, the speed and the typing time saved. */
export function HomeStats({ week, days }: { week: Totals; days: UsageDay[] }) {
  return (
    <StatsCard title="This week" className="mb-10">
      <Figure name="Words" extra={<Sparkline days={days.slice(-7)} />}>
        {week.words.toLocaleString()}
      </Figure>
      <Figure name="Words per minute">{week.wordsPerMinute.toString()}</Figure>
      <Figure name="Time saved">
        {week.savedSeconds < 1 ? "–" : shortDuration(week.savedSeconds)}
      </Figure>
    </StatsCard>
  );
}

type StatsCardProps = {
  /** What the figures cover, such as "This week", over them on the left. */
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
      className={`rounded-lg border border-rule bg-paper p-5 shadow-card ${className}`}
    >
      <h2 className="mb-2 text-xs font-medium text-pencil">{title}</h2>
      <dl className="grid grid-cols-3 divide-x divide-rule [&>*]:px-5 [&>*:first-child]:pl-0 [&>*:last-child]:pr-0">
        {children}
      </dl>
    </section>
  );
}

type FigureProps = {
  name: string;
  children: ReactNode;
  /** On the right of the number, such as a small chart. */
  extra?: ReactNode;
};

/** A figure: the number, 24 px, and what it counts under it. */
export function Figure({ name, children, extra }: FigureProps) {
  return (
    <div className="flex items-end justify-between gap-3">
      <div className="flex min-w-0 flex-col">
        <dt className="order-2 mt-0.5 text-sm text-pencil">{name}</dt>
        <dd className="order-1 text-figure font-semibold tracking-[-0.02em] tabular-nums">
          {children}
        </dd>
      </div>
      {extra}
    </div>
  );
}

/**
 * The words of each of the last days as small bars, 28 px tall, in the usage
 * chart's colors: today in full green, the days before lighter.
 */
function Sparkline({ days }: { days: UsageDay[] }) {
  const most = Math.max(1, ...days.map((d) => d.words));
  const total = days.reduce((sum, d) => sum + d.words, 0);
  return (
    <span
      role="img"
      aria-label={`${count(total, "word")} over the last ${String(days.length)} days`}
      className="mb-1 flex h-7 shrink-0 items-end gap-[3px]"
    >
      {days.map((day, i) => (
        <span
          key={day.date}
          className={`w-[5px] rounded-t-[2px] ${i === days.length - 1 ? "bg-brand-solid" : "bg-bar"}`}
          style={{ height: day.words > 0 ? `max(2px, ${String((day.words / most) * 100)}%)` : "0" }}
        />
      ))}
    </span>
  );
}
