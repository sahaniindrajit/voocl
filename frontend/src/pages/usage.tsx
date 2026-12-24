import { type ReactNode, useState } from "react";
import { Figure, Figures } from "@/components/home-stats";
import { LoadError } from "@/components/load-error";
import { Page } from "@/components/page";
import { UsageChart } from "@/components/usage-chart";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/segmented";
import { type UsageDay, useUsage } from "@/hooks/use-usage";
import { cost, dateLabel, savedLabel, shortDuration } from "@/lib/format";
import { chartOf, type Period, periodChange, savedOn } from "@/lib/usage-chart";

const periods: [Period, string][] = [
  ["today", "Today"],
  ["week", "7 days"],
  ["month", "30 days"],
  ["allTime", "All time"],
];

/** What the totals of each period cover, for screen readers. */
const periodNames: Record<Period, string> = {
  today: "Today",
  week: "Last 7 days",
  month: "Last 30 days",
  allTime: "All time",
};

/** The days each period compares with the same number of days before. */
const compared: Partial<Record<Period, number>> = { week: 7, month: 30 };

/**
 * Under the time saved: how it compares with the days before, when there's
 * enough history. The line is there in every period, so nothing moves.
 */
function Change({ period, days }: { period: Period; days: UsageDay[] }) {
  const n = compared[period];
  const seconds = n === undefined ? undefined : periodChange(days, n);
  let text: ReactNode;
  if (period === "today") {
    // Yesterday's whole day: what it saved is known, by the hour it isn't.
    const yesterday = days.length >= 2 ? savedOn(days.at(-2)) : undefined;
    text =
      yesterday === undefined
        ? "So far today"
        : `So far today · Yesterday: ${yesterday < 1 ? "–" : savedLabel(yesterday)}`;
  } else if (n === undefined) text = "";
  else if (seconds === undefined) text = "Not enough history to compare";
  else if (Math.abs(seconds) < 60) text = `About the same as the ${String(n)} days before`;
  else {
    const more = seconds > 0;
    text = (
      <>
        <span aria-hidden="true">{more ? "↑" : "↓"}</span> {shortDuration(Math.abs(seconds))}{" "}
        {more ? "more" : "less"} than the {n} days before
      </>
    );
  }
  return <dd className="mt-0.5 h-5 text-sm text-pencil tabular-nums">{text}</dd>;
}

/** The time saved, words per day as a chart, and the totals of a period. */
export function UsagePage() {
  const { summary, error } = useUsage();
  const [period, setPeriod] = useState<Period>("week");
  const totals = summary?.[period];
  return (
    <Tabs
      value={period}
      onValueChange={(value) => {
        const picked = periods.find(([key]) => key === value);
        if (picked) setPeriod(picked[0]);
      }}
    >
      <Page
        title="Usage"
        intro="What you’ve dictated, counted on this computer only"
        tools={
          <TabsList aria-label="Period">
            {periods.map(([key, name]) => (
              <TabsTrigger key={key} value={key}>
                {name}
              </TabsTrigger>
            ))}
          </TabsList>
        }
      >
        {error !== undefined && <LoadError message={error} />}
        {summary !== undefined && totals !== undefined && (
          <TabsContent value={period}>
            <dl className="mb-9">
              <dt className="text-sm font-medium text-pencil">Time saved compared with typing</dt>
              <dd className="text-2xl type-display tabular-nums">
                {totals.savedSeconds < 1 ? "–" : savedLabel(totals.savedSeconds)}
              </dd>
              <Change period={period} days={summary.days ?? []} />
            </dl>
            {/* The chart and the period's totals in one card. */}
            <section
              aria-label={periodNames[period]}
              className="rounded-lg border border-outline bg-paper p-5 shadow-card"
            >
              <UsageChart
                key={period}
                chart={chartOf(period, summary.days ?? [], summary.todayByHour ?? [])}
              />
              <div className="mt-5 border-t border-rule pt-5">
                <Figures>
                  <Figure name="Dictations">{totals.dictations.toLocaleString()}</Figure>
                  <Figure name="Words">{totals.words.toLocaleString()}</Figure>
                  <Figure name="Estimated cost">{cost(totals.costUsd)}</Figure>
                </Figures>
              </div>
            </section>
            <p className="mt-6 text-xs text-pencil">
              Cost uses {dateLabel(summary.pricesUpdated)} prices. Time saved assumes typing at 40
              wpm.
            </p>
          </TabsContent>
        )}
      </Page>
    </Tabs>
  );
}
