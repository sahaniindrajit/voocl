import { useState } from "react";
import { LoadError } from "@/components/load-error";
import { Page } from "@/components/page";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/segmented";
import { type Totals, useUsage } from "@/hooks/use-usage";
import { cost, dateLabel, shortDuration } from "@/lib/format";

const periods = [
  ["today", "Today"],
  ["week", "7 days"],
  ["month", "30 days"],
  ["allTime", "All time"],
] as const;

type Period = (typeof periods)[number][0];

const tiles: { name: string; value: (t: Totals) => string; hint: (t: Totals) => string }[] = [
  {
    name: "Time saved",
    value: (t) => (t.savedSeconds < 1 ? "—" : shortDuration(t.savedSeconds)),
    hint: () => "compared with typing",
  },
  {
    name: "Words",
    value: (t) => t.words.toLocaleString(),
    hint: (t) => (t.words === 0 ? "" : `${t.wordsPerMinute.toString()} per minute`),
  },
  {
    name: "Dictations",
    value: (t) => t.dictations.toLocaleString(),
    hint: (t) => (t.audioSeconds < 1 ? "" : `${shortDuration(t.audioSeconds)} spoken`),
  },
  { name: "Estimated cost", value: (t) => cost(t.costUsd), hint: () => "at the providers’ prices" },
];

export function UsagePage() {
  const { summary, error } = useUsage();
  const [period, setPeriod] = useState<Period>("week");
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
        {summary !== undefined && (
          <TabsContent value={period}>
            <dl className="grid grid-cols-2 gap-3">
              {tiles.map(({ name, value, hint }) => (
                <div key={name} className="flex flex-col rounded-lg bg-wash px-5 py-4">
                  <dt className="order-1 text-sm text-pencil">{name}</dt>
                  <dd className="order-2 mt-1 text-xl font-semibold tracking-[-0.02em] tabular-nums">
                    {value(summary[period])}
                  </dd>
                  <dd className="order-3 min-h-5 text-sm text-pencil tabular-nums">
                    {hint(summary[period])}
                  </dd>
                </div>
              ))}
            </dl>
            <p className="mt-5 max-w-[60ch] px-1 text-sm text-pencil">
              Costs are estimates with the providers’ prices from {dateLabel(summary.pricesUpdated)}
              . Time saved compares with typing 40 words per minute. These totals stay when you
              clear the history.
            </p>
          </TabsContent>
        )}
      </Page>
    </Tabs>
  );
}
