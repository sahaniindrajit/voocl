import { type ReactNode, useState } from "react";
import { LoadError } from "@/components/load-error";
import { Page } from "@/components/page";
import { UsageChart } from "@/components/usage-chart";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/segmented";
import { useUsage } from "@/hooks/use-usage";
import { cost, dateLabel, shortDuration } from "@/lib/format";
import { chartBars, type Period } from "@/lib/usage-chart";

const periods: [Period, string][] = [
  ["today", "Today"],
  ["week", "7 days"],
  ["month", "30 days"],
  ["allTime", "All time"],
];

// The chart shows a week for today too, so its title says which days.
const captions: Record<Period, string> = {
  today: "Words per day, last 7 days",
  week: "Words per day, last 7 days",
  month: "Words per day, last 30 days",
  allTime: "Words per day, last 30 days",
};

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
              <dt className="text-sm text-pencil">Time saved compared with typing</dt>
              <dd className="text-2xl font-semibold tracking-[-0.02em] tabular-nums">
                {totals.savedSeconds < 1 ? "–" : shortDuration(totals.savedSeconds)}
              </dd>
            </dl>
            <UsageChart
              key={period}
              bars={chartBars(summary.days ?? [], period)}
              caption={captions[period]}
            />
            <dl className="mt-9 grid grid-cols-3 gap-6 border-t border-rule pt-5">
              <Total name="Dictations">{totals.dictations.toLocaleString()}</Total>
              <Total name="Words">{totals.words.toLocaleString()}</Total>
              <Total name="Estimated cost">{cost(totals.costUsd)}</Total>
            </dl>
            <p className="mt-3 text-xs text-pencil">
              Estimated with the providers’ prices from {dateLabel(summary.pricesUpdated)} and
              typing at 40 words a minute.
            </p>
          </TabsContent>
        )}
      </Page>
    </Tabs>
  );
}

/** A total of the period: its name above, the number under it. */
function Total({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-pencil">{name}</dt>
      <dd className="mt-0.5 text-lg font-semibold tabular-nums">{children}</dd>
    </div>
  );
}
