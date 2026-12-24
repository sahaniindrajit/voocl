import type { UsageDay } from "@bindings/services";

/** A day of the activity calendar. */
export type Cell = {
  date: string;
  words: number;
  dictations: number;
  /** From 0, nothing, to 4, about as much as on the busiest days. */
  level: 0 | 1 | 2 | 3 | 4;
  /** Before the first dictation ever: there was nothing to count yet. */
  before: boolean;
  /** The column, a week, and the row, a weekday, from 0. */
  week: number;
  row: number;
};

export type Calendar = {
  cells: Cell[];
  weeks: number;
  /** The first week of each month, with its name. */
  months: { week: number; label: string }[];
  /** The names of the seven rows. */
  weekdays: string[];
};

/** A day as Go sends it, YYYY-MM-DD in local time, at local midnight. */
const dayOf = (date: string) => new Date(`${date}T00:00:00`);

/** The first day of the week where the user is, 0 for Sunday; Monday where the browser can't say. */
export function firstWeekday(): number {
  type WeekInfo = { firstDay: number };
  type Locale = Intl.Locale & { getWeekInfo?: () => WeekInfo; weekInfo?: WeekInfo };
  let locale: Locale;
  try {
    locale = new Intl.Locale(navigator.language);
  } catch {
    return 1; // not a language, such as "C" on Linux without one
  }
  return (locale.getWeekInfo?.() ?? locale.weekInfo ?? { firstDay: 1 }).firstDay % 7;
}

/** How close two month names may start, in weeks, before the first is left out. */
const monthGap = 3;

/** With fewer days than this, the busiest one says little. */
const fewDays = 5;

/**
 * Lays days out as a calendar with a column per week and a row per weekday.
 * days are oldest first and end today; only as many weeks as fit are kept,
 * the last one up to today. How strong a day is goes by the busy days, the
 * top tenth, so one record day doesn't make every other look empty.
 */
export function calendarOf(days: UsageDay[], weeks: number, first = 0): Calendar {
  const last = days.at(-1);
  if (last === undefined) return { cells: [], weeks, months: [], weekdays: [] };
  const rowOf = (date: Date) => (date.getDay() - first + 7) % 7;
  const shown = days.slice(-((weeks - 1) * 7 + rowOf(dayOf(last.date)) + 1));
  // By all days, not only those shown, so a day looks the same wherever it's shown.
  const active = days
    .map((d) => d.words)
    .filter((w) => w > 0)
    .sort((a, b) => a - b);
  const busy = active[Math.floor((active.length - 1) * 0.9)] ?? 0;
  // In the first days there's nothing to compare with yet, so none is as strong as a busy one.
  const most = active.length < fewDays ? 2 : 4;
  const levelOf = (words: number) =>
    (words <= 0
      ? 0
      : Math.min(Math.max(Math.ceil((words / busy) * most), 1), most)) as Cell["level"];

  // The last column ends today; the first may start in the middle of its week.
  const end = shown.length - 1 - rowOf(dayOf(last.date));
  const start = days.find((d) => d.words > 0)?.date ?? last.date;
  const cells = shown.map((day, i) => ({
    date: day.date,
    words: day.words,
    dictations: day.dictations,
    level: levelOf(day.words),
    before: day.date < start,
    week: weeks - 1 + Math.floor((i - end) / 7),
    row: rowOf(dayOf(day.date)),
  }));

  const months: Calendar["months"] = [];
  let month = -1;
  for (const cell of cells) {
    const date = dayOf(cell.date);
    if (date.getMonth() === month) continue;
    month = date.getMonth();
    const label = date.toLocaleDateString(undefined, { month: "short" });
    const before = months.at(-1);
    if (before !== undefined && cell.week - before.week < monthGap) months.pop();
    months.push({ week: cell.week, label });
  }
  // A name this close to the right edge would be cut off.
  if ((months.at(-1)?.week ?? 0) > weeks - 2) months.pop();

  const sunday = new Date(2026, 0, 4);
  const weekdays = Array.from({ length: 7 }, (_, row) => {
    const date = new Date(sunday);
    date.setDate(sunday.getDate() + ((row + first) % 7));
    return date.toLocaleDateString(undefined, { weekday: "short" });
  });
  return { cells, weeks, months, weekdays };
}

/** A day of the calendar for reading, such as "Tuesday, December 17". */
export function cellName(date: string): string {
  return dayOf(date).toLocaleDateString(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
  });
}

/** The same where there's little room, such as "Tue, Dec 17". */
export function cellShortName(date: string): string {
  return dayOf(date).toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
}

/** Only the weekday, such as "Tue". */
export function weekday(date: string): string {
  return dayOf(date).toLocaleDateString(undefined, { weekday: "short" });
}

/** The words of each month, oldest first, for screen readers. */
export function monthTotals(days: UsageDay[]): { name: string; words: number }[] {
  const totals: { key: string; name: string; words: number }[] = [];
  for (const day of days) {
    const key = day.date.slice(0, 7);
    const last = totals.at(-1);
    if (last?.key === key) last.words += day.words;
    else {
      const name = dayOf(day.date).toLocaleDateString(undefined, {
        month: "long",
        year: "numeric",
      });
      totals.push({ key, name, words: day.words });
    }
  }
  return totals.filter((t) => t.words > 0).map(({ name, words }) => ({ name, words }));
}

/** The day with the most words, if there's any. */
export function bestDay(days: UsageDay[]): UsageDay | undefined {
  const best = days.reduce<UsageDay | undefined>(
    (top, day) => (day.words > (top?.words ?? 0) ? day : top),
    undefined,
  );
  return best;
}

/** In the first four weeks after the first dictation: too early for a calendar of months. */
export function isNew(days: UsageDay[]): boolean {
  const first = days.findIndex((d) => d.words > 0);
  return first === -1 || days.length - first <= 28;
}

/** How many weeks back the first day with words is, with that week and this one. */
export function weeksSince(days: UsageDay[]): number {
  const first = days.findIndex((d) => d.words > 0);
  return first === -1 ? 0 : Math.ceil((days.length - first) / 7) + 1;
}
