import { useState } from "react";
import { Figure, StatsCard } from "@/components/home-stats";
import { LoadError } from "@/components/load-error";
import { Page } from "@/components/page";
import { UsageChart } from "@/components/usage-chart";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/segmented";
import { useUsage } from "@/hooks/use-usage";
import { cost, dateLabel, shortDuration } from "@/lib/format";
import { chartOf, type Period, weekChange } from "@/lib/usage-chart";

const periods: [Period, string][] = [
  ["today", "Today"],
  ["week", "7 days"],
  ["month", "30 days"],
  ["allTime", "All time"],
];

/** What the totals of each period cover, over their card. */
const periodNames: Record<Period, string> = {
  today: "Today",
  week: "Last 7 days",
  month: "Last 30 days",
  allTime: "All time",
};

/** Under the time saved: how it compares with the 7 days before, when it can. */
function Change({ seconds }: { seconds: number | undefined }) {
  if (seconds === undefined || Math.abs(seconds) < 60) return null;
  const more = seconds > 0;
  return (
    <dd className="mt-0.5 text-sm text-pencil tabular-nums">
      <span aria-hidden="true">{more ? "↑" : "↓"}</span> {shortDuration(Math.abs(seconds))}{" "}
      {more ? "more" : "less"} than the 7 days before
    </dd>
  );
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
        intro="What you’ve dictated, counted on this computer only."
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
              <dd className="text-2xl font-semibold tracking-[-0.02em] tabular-nums">
                {totals.savedSeconds < 1 ? "–" : shortDuration(totals.savedSeconds)}
              </dd>
              {period === "week" && <Change seconds={weekChange(summary.days ?? [])} />}
            </dl>
            <UsageChart
              key={period}
              chart={chartOf(period, summary.days ?? [], summary.todayByHour ?? [])}
            />
            <StatsCard title={periodNames[period]} className="mt-9">
              <Figure name="Dictations">{totals.dictations.toLocaleString()}</Figure>
              <Figure name="Words">{totals.words.toLocaleString()}</Figure>
              <Figure name="Estimated cost">{cost(totals.costUsd)}</Figure>
            </StatsCard>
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
