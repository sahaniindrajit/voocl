import type { UsageDay } from "@/hooks/use-usage";
import { bestDay, cellName, weekday } from "@/lib/activity";
import { count } from "@/lib/format";

/** A day's color by its share of the best day's words. */
const heat = ["bg-heat-1", "bg-heat-2", "bg-heat-3", "bg-heat-4"] as const;

/**
 * The last seven days, a large stroke for each with words, leaning as the
 * logo's cursor, and a dot for the others. For the first weeks, when a
 * calendar of months would be a field of empty days.
 */
export function WeekStrip({ days, className = "" }: { days: UsageDay[]; className?: string }) {
  const best = bestDay(days)?.words ?? 0;
  const shown = days.slice(-7);
  return (
    <ul aria-label="Last 7 days" className={`grid grid-cols-7 ${className}`}>
      {shown.map(({ date, words }, i) => {
        const level = Math.max(Math.ceil((words / Math.max(best, 1)) * heat.length), 1) - 1;
        const today = i === shown.length - 1;
        return (
          <li key={date} className="grid justify-items-center gap-2">
            <span className="grid h-12 place-items-center" aria-hidden="true">
              {words > 0 ? (
                <span
                  data-mark=""
                  className={`h-11 w-3 rotate-20 rounded-full ${heat[level] ?? heat[3]}`}
                />
              ) : (
                <span className="size-1.5 rounded-full bg-control" />
              )}
            </span>
            <span
              aria-hidden="true"
              className={`text-xs ${today ? "font-semibold text-ink" : "text-pencil"}`}
            >
              {today ? "Today" : weekday(date)}
            </span>
            <span className="sr-only">
              {cellName(date)}: {count(words, "word")}
            </span>
          </li>
        );
      })}
    </ul>
  );
}
