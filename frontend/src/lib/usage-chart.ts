import type { UsageDay } from "@bindings/services";

export type Period = "today" | "week" | "month" | "allTime";

/** A bar of the usage chart: a day, or an hour of today. */
export type Bar = {
  key: string;
  words: number;
  /** Under the bar, or "" where labels would crowd. */
  label: string;
  /** Long, for the tooltip and screen readers, such as "Tuesday, December 17". */
  name: string;
  /** Today, or this hour: in full green. */
  highlight: boolean;
  /** An hour still to come: no bar at all. */
  future: boolean;
};

/** The bars of a period, and the chart's caption, which says what they are. */
export type Chart = { bars: Bar[]; caption: string };

const dayOf = (date: string) => new Date(`${date}T00:00:00`);

/** "12 AM", "6 PM", or "18" where the clock has 24 hours. */
const hourName = (hour: number) =>
  new Date(2026, 0, 1, hour).toLocaleTimeString(undefined, { hour: "numeric" });

/**
 * The chart of a period: today by the hour, 7 days for the last week and 30
 * days otherwise. days are the last 30, oldest first and ending today; hours
 * are today's 24, from midnight; hour is the current one.
 */
export function chartOf(
  period: Period,
  days: UsageDay[],
  hours: number[],
  hour = new Date().getHours(),
): Chart {
  if (period === "today") return { bars: hourBars(hours, hour), caption: "Words by hour, today" };
  const n = period === "week" ? 7 : 30;
  return { bars: dayBars(days.slice(-n), n), caption: `Words per day, last ${String(n)} days` };
}

function hourBars(hours: number[], now: number): Bar[] {
  return Array.from({ length: 24 }, (_, h) => ({
    key: String(h),
    words: hours[h] ?? 0,
    // Every 6 hours, so the labels never crowd.
    label: h % 6 === 0 ? hourName(h) : "",
    name: `${hourName(h)} to ${hourName((h + 1) % 24)}`,
    highlight: h === now,
    future: h > now,
  }));
}

function dayBars(shown: UsageDay[], n: number): Bar[] {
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
      key: day.date,
      words: day.words,
      label,
      name: last ? `Today, ${long}` : long,
      highlight: last,
      future: false,
    };
  });
}

/**
 * The lines of the chart's scale for a largest value: a round step of 1, 2,
 * 2.5 or 5 times a power of ten, 2 to 4 steps, and the lowest top at or
 * above max, with more lines where two tops tie. Steps are whole numbers, as
 * words are.
 */
export function niceTicks(max: number): number[] {
  if (max <= 0) return [0];
  const power = Math.floor(Math.log10(max / 4));
  let best = { top: Infinity, n: 0, step: 1 };
  for (const e of [power, power + 1]) {
    for (const m of [1, 2, 2.5, 5]) {
      const step = m * 10 ** e;
      if (step < 1 || !Number.isInteger(step)) continue;
      const n = Math.ceil(max / step);
      const top = n * step;
      // One step says little; it's only for the smallest values.
      if (n < 2 && max > 1) continue;
      if (n <= 4 && (top < best.top || (top === best.top && n > best.n))) best = { top, n, step };
    }
  }
  return Array.from({ length: best.n + 1 }, (_, i) => i * best.step);
}
