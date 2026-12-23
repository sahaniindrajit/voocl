import { LoadError } from "@/components/load-error";
import { Page } from "@/components/page";
import { type Totals, useUsage } from "@/hooks/use-usage";
import { clock, cost, dateLabel, duration } from "@/lib/format";

const periods = [
  ["today", "Today"],
  ["week", "7 days"],
  ["month", "30 days"],
  ["allTime", "All time"],
] as const;

const metrics: { name: string; value: (t: Totals) => string }[] = [
  { name: "Dictations", value: (t) => t.dictations.toLocaleString() },
  { name: "Words", value: (t) => t.words.toLocaleString() },
  { name: "Words per minute", value: (t) => (t.words === 0 ? "–" : t.wordsPerMinute.toString()) },
  { name: "Time spoken", value: (t) => clock(t.audioSeconds) },
  { name: "Typing time saved", value: (t) => clock(t.savedSeconds) },
  { name: "Estimated cost", value: (t) => cost(t.costUsd) },
];

const numberCell = "px-5 py-3 text-right tabular-nums";

export function UsagePage() {
  const { summary, error } = useUsage();
  return (
    <Page
      title="Usage"
      intro={
        summary !== undefined && summary.allTime.savedSeconds >= 60
          ? `Speaking instead of typing has saved you about ${duration(summary.allTime.savedSeconds)}.`
          : "Your dictations are counted here, on this computer only."
      }
    >
      {error !== undefined && <LoadError message={error} />}
      {summary !== undefined && (
        <>
          <div className="overflow-hidden rounded-xl border border-rule">
            <table className="w-full table-fixed">
              <thead className="bg-wash/70 text-sm text-pencil">
                <tr>
                  <td className="w-[34%]" />
                  {periods.map(([key, name]) => (
                    <th key={key} scope="col" className={`${numberCell} font-medium`}>
                      {name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {metrics.map(({ name, value }) => (
                  <tr key={name} className="border-t border-rule">
                    <th scope="row" className="px-5 py-3 text-left font-medium">
                      {name}
                    </th>
                    {periods.map(([key]) => (
                      <td key={key} className={numberCell}>
                        {value(summary[key])}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-4 max-w-[36rem] px-1 text-sm text-pencil">
            Costs are estimates with the providers’ prices from {dateLabel(summary.pricesUpdated)}.
            Time saved compares with typing 40 words per minute. These totals stay when you clear
            the history.
          </p>
        </>
      )}
    </Page>
  );
}
