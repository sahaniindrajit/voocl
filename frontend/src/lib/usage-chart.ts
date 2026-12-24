import type { UsageDay } from "@bindings/services";

export type Period = "today" | "week" | "month" | "allTime";

/** A bar of the usage chart: a day, or an hour of today. */
export type Bar = {
  key: string;
  words: number;
  /** Long, for the tooltip and screen readers, such as "Tuesday, December 17". */
  name: string;
  /** Today, or this hour: in full green. */
  highlight: boolean;
  /** An hour still to come: no bar at all. */
  future: boolean;
};

/**
 * A label under the plot. at is where it sits, from 0 (the left edge) to 1
 * (the right edge); labels at the edges line up with them.
 */
export type Tick = { at: number; label: string; strong: boolean };

/**
 * The bars of a period, the labels under them, and the caption, which says
 * what they are. now is where a dashed line marks the current hour, from 0
 * to 1, on today's chart.
 */
export type Chart = {
  bars: Bar[];
  ticks: Tick[];
  caption: string;
  /** What a bar counts, shown over the plot, such as "Words per day". */
  unit: string;
  now?: number;
};

/**
 * A day as Go sends it, YYYY-MM-DD in local time, at local midnight. Parsing
 * the bare date would read it as UTC, a day early west of Greenwich.
 */
const dayOf = (date: string) => new Date(`${date}T00:00:00`);

/** The local day of a time, as YYYY-MM-DD, as Go names days. */
export function dateKey(at: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${String(at.getFullYear())}-${pad(at.getMonth() + 1)}-${pad(at.getDate())}`;
}

/** "12 AM", "6 PM", or "18" where the clock has 24 hours. */
const hourName = (hour: number) =>
  new Date(2026, 0, 1, hour).toLocaleTimeString(undefined, { hour: "numeric" });

/**
 * The chart of a period: today by the hour, 7 days for the last week and 30
 * days otherwise. days are the last ones, oldest first, normally ending
 * today; hours are today's 24, from midnight. Today is the day of now on this
 * computer's clock, so a list from before midnight never calls yesterday
 * "Today".
 */
export function chartOf(
  period: Period,
  days: UsageDay[],
  hours: number[],
  now: Date = new Date(),
): Chart {
  const hour = now.getHours();
  if (period === "today") {
    return {
      bars: hourBars(hours, hour),
      ticks: hourTicks(),
      caption: "Words by hour, today",
      unit: "Words by hour",
      now: (hour + 0.5) / 24,
    };
  }
  const n = period === "week" ? 7 : 30;
  const shown = days.slice(-n);
  return {
    bars: dayBars(shown, dateKey(now)),
    ticks: dayTicks(shown, n, dateKey(now)),
    caption: `Words per day, last ${String(n)} days`,
    unit: "Words per day",
  };
}

function hourBars(hours: number[], now: number): Bar[] {
  return Array.from({ length: 24 }, (_, h) => ({
    key: String(h),
    words: hours[h] ?? 0,
    name: `${hourName(h)} to ${hourName((h + 1) % 24)}`,
    highlight: h === now,
    future: h > now,
  }));
}

/**
 * The hours of a day on its edges and every 6 hours between them, midnight
 * at both ends. "Now" is on the plot, at the top of the current hour's line,
 * so it never crowds them.
 */
function hourTicks(): Tick[] {
  return [0, 6, 12, 18, 24].map((h) => ({ at: h / 24, label: hourName(h % 24), strong: false }));
}

/** Every day of a week; every 7th day back from the last of a month; today in full. */
function dayTicks(shown: UsageDay[], n: number, today: string): Tick[] {
  const ticks: Tick[] = [];
  shown.forEach((day, i) => {
    const back = shown.length - 1 - i;
    if (n !== 7 && back % 7 !== 0) return;
    const date = dayOf(day.date);
    let label = date.toLocaleDateString(
      undefined,
      n === 7 ? { weekday: "short" } : { month: "short", day: "numeric" },
    );
    const isToday = day.date === today;
    if (isToday) label = "Today";
    ticks.push({ at: (i + 0.5) / shown.length, label, strong: isToday });
  });
  return ticks;
}

function dayBars(shown: UsageDay[], today: string): Bar[] {
  return shown.map((day) => {
    const date = dayOf(day.date);
    const last = day.date === today;
    const long = date.toLocaleDateString(undefined, {
      weekday: "long",
      month: "long",
      day: "numeric",
    });
    return {
      key: day.date,
      words: day.words,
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

/**
 * The lines of the chart's scale for its bars: a nice step over the largest
 * bar with a tenth more on top, so the tallest bar never touches the top line.
 */
export function chartTicks(max: number): number[] {
  return niceTicks(Math.ceil(max * 1.1));
}

/** Typing speed the time saved is measured against, in words per minute, as in Go. */
const typingSpeed = 40;

/** The typing time saved by some days, in seconds, as Go counts it for a period. */
function savedBy(days: UsageDay[]): number {
  const words = days.reduce((sum, d) => sum + d.words, 0);
  const audio = days.reduce((sum, d) => sum + d.audioSeconds, 0);
  return Math.max((words / typingSpeed) * 60 - audio, 0);
}

/** The typing time a day saved, in seconds; undefined without the day. */
export function savedOn(day: UsageDay | undefined): number | undefined {
  return day === undefined ? undefined : savedBy([day]);
}

/**
 * How much more time the last n days saved than the n before them, in
 * seconds, from days that are oldest first and end today. Undefined without
 * 2n days, or when the n before saved nothing, so there's nothing to compare.
 */
export function periodChange(days: UsageDay[], n: number): number | undefined {
  if (days.length < 2 * n) return undefined;
  const before = savedBy(days.slice(-2 * n, -n));
  if (before < 1) return undefined;
  return savedBy(days.slice(-n)) - before;
}

/** A box to place along a line: where it'd be centered, how wide it is and the line's length. */
export type TipPlace = {
  center: number;
  width: number;
  room: number;
  /** What it must stay clear of, such as "Now", from where to where. */
  now?: { from: number; to: number } | undefined;
  /** The room to keep between them. */
  gap: number;
};

/**
 * Where a box starts: centered on its place but inside the line, and clear
 * of "Now", on the side of it where its place is, or the other side when
 * that one has no room. Without room on either side, it stays centered.
 */
export function tipLeft({ center, width, room, now, gap }: TipPlace): number {
  const clamp = (left: number) => Math.min(Math.max(left, 0), Math.max(room - width, 0));
  const left = clamp(center - width / 2);
  if (now === undefined) return left;
  const clear = (l: number) => l + width + gap <= now.from || l >= now.to + gap;
  if (clear(left)) return left;
  const before = now.from - gap - width;
  const after = now.to + gap;
  const sides = center < (now.from + now.to) / 2 ? [before, after] : [after, before];
  const fits = sides.find((l) => l >= 0 && l + width <= room);
  return fits ?? left;
}
