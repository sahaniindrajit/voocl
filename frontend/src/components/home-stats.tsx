import { ClockCounterClockwiseIcon, CoinsIcon, TextAaIcon } from "@phosphor-icons/react";
import { Figure } from "@/components/figure";
import { card, cardTitle } from "@/components/page";
import type { Totals } from "@/hooks/use-usage";
import { cost, noValue, savedLabel } from "@/lib/format";

/**
 * The last 7 days' words, the typing time saved and what they cost, each on a
 * line with its icon. Usage has the chart and the rest.
 */
export function HomeStats({
  week,
  local,
  className = "",
}: {
  week: Totals;
  /** In Local mode nobody is paid. */
  local: boolean;
  className?: string;
}) {
  return (
    <section aria-label="Last 7 days" className={`${card} px-5 pt-4 pb-2 ${className}`}>
      <h2 className={cardTitle}>Last 7 days</h2>
      <dl className="mt-1 divide-y divide-rule">
        <Figure className="py-2.5" icon={TextAaIcon} name="Words">
          {week.words.toLocaleString()}
        </Figure>
        <Figure className="py-2.5" icon={ClockCounterClockwiseIcon} name="Time saved">
          {week.savedSeconds < 1 ? noValue : savedLabel(week.savedSeconds)}
        </Figure>
        <Figure
          className="py-2.5"
          icon={CoinsIcon}
          name={
            <>
              Estimated cost
              {!local && <span className="block text-xs">Paid to your provider</span>}
            </>
          }
        >
          {cost(week.costUsd)}
        </Figure>
      </dl>
    </section>
  );
}
