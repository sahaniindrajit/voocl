import { useState } from "react";
import { Figure } from "@/components/home-stats";
import { LoadError } from "@/components/load-error";
import { Page } from "@/components/page";
import { UsageChart } from "@/components/usage-chart";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/segmented";
import { useUsage } from "@/hooks/use-usage";
import { cost, dateLabel, shortDuration } from "@/lib/format";
import { chartOf, type Period } from "@/lib/usage-chart";

const periods: [Period, string][] = [
  ["today", "Today"],
  ["week", "7 days"],
  ["month", "30 days"],
  ["allTime", "All time"],
];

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
            </dl>
            <UsageChart
              key={period}
              chart={chartOf(period, summary.days ?? [], summary.todayByHour ?? [])}
            />
            <dl className="mt-9 grid grid-cols-3 gap-6 border-t border-rule pt-5">
              <Figure name="Dictations">{totals.dictations.toLocaleString()}</Figure>
              <Figure name="Words">{totals.words.toLocaleString()}</Figure>
              <Figure name="Estimated cost">{cost(totals.costUsd)}</Figure>
            </dl>
            <p className="mt-4 text-sm text-pencil">
              Estimated with the providers’ prices from {dateLabel(summary.pricesUpdated)} and
              typing at 40 words a minute.
            </p>
          </TabsContent>
        )}
      </Page>
    </Tabs>
  );
}
