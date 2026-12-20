import { LoadError } from "@/components/load-error";
import { Page, Row } from "@/components/page";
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

const numberCell = "w-28 text-right tabular-nums last:font-semibold";

export function UsagePage() {
  const { summary, error } = useUsage();
  return (
    <Page title="Usage">
      {error !== undefined && <LoadError message={error} />}
      {summary !== undefined && (
        <>
          <Row className="pb-7">
            <p>
              {summary.allTime.savedSeconds >= 60
                ? `Speaking instead of typing has saved you about ${duration(summary.allTime.savedSeconds)}.`
                : "Your dictations are counted here, on this computer only."}
            </p>
          </Row>
          <table className="table-fixed">
            <thead className="text-sm text-pencil">
              <tr>
                <td className="w-(--margin)" />
                {periods.map(([key, name]) => (
                  <th key={key} scope="col" className={`${numberCell} pb-1 font-normal`}>
                    {name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {metrics.map(({ name, value }) => (
                <tr key={name}>
                  <th scope="row" className="py-1.5 pr-5 text-right font-normal text-pencil">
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
          <Row className="pt-7">
            <p className="max-w-[30rem] text-sm text-pencil">
              Costs are estimates with the providers’ prices from {dateLabel(summary.pricesUpdated)}
              . Time saved compares with typing 40 words per minute. These totals stay when you
              clear the history.
            </p>
          </Row>
        </>
      )}
    </Page>
  );
}
