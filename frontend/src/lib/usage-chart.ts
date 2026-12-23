import type { UsageDay } from "@bindings/services";

export type Period = "today" | "week" | "month" | "allTime";

/** A bar of the usage chart. */
export type Bar = {
  date: string;
  words: number;
  /** Under the bar, or "" where labels would crowd. */
  label: string;
  /** Long, for the tooltip and screen readers, such as "Tuesday, December 17". */
  name: string;
  /** Today, which is in full blue in every period. */
  highlight: boolean;
};

const dayOf = (date: string) => new Date(`${date}T00:00:00`);

/**
 * The bars for a period: 7 days for today and the last 7 days, 30 days
 * otherwise. days are the last 30, oldest first and ending today.
 */
export function chartBars(days: UsageDay[], period: Period): Bar[] {
  const n = period === "today" || period === "week" ? 7 : 30;
  const shown = days.slice(-n);
  return shown.map((day, i) => {
    const date = dayOf(day.date);
    const last = i === shown.length - 1;
    // Every day of a week; every 7th day back from today of a month.
    const labelled = n === 7 || (shown.length - 1 - i) % 7 === 0;
    let label = "";
    if (last) label = "Today";
    else if (labelled) {
      label =
        n === 7
          ? date.toLocaleDateString(undefined, { weekday: "short" })
          : date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
    }
    const long = date.toLocaleDateString(undefined, {
      weekday: "long",
      month: "long",
      day: "numeric",
    });
    return {
      date: day.date,
      words: day.words,
      label,
      name: last ? `Today, ${long}` : long,
      highlight: last,
    };
  });
}

/** A round number at or above the largest value, for the chart's top line. */
export function niceMax(max: number): number {
  if (max <= 0) return 0;
  const step = 10 ** Math.floor(Math.log10(max));
  for (const m of [1, 2, 2.5, 5, 7.5, 10]) {
    if (m * step >= max && Number.isInteger(m * step)) return m * step;
  }
  return 10 * step;
}
