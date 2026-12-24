import { afterEach, describe, expect, it, vi } from "vitest";
import type { UsageDay } from "@bindings/services";
import { bestDay, calendarOf, firstWeekday, isNew, monthTotals, weeksSince } from "./activity";

/** n days ending on a date, each with the words given for its index. */
function daysTo(end: string, n: number, words: (i: number) => number): UsageDay[] {
  return Array.from({ length: n }, (_, i) => {
    const date = new Date(`${end}T00:00:00`);
    date.setDate(date.getDate() - (n - 1 - i));
    const pad = (v: number) => String(v).padStart(2, "0");
    const key = `${String(date.getFullYear())}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
    return { date: key, words: words(i), dictations: 1, audioSeconds: 1 };
  });
}

describe("firstWeekday", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it.each([
    ["en-US", 0],
    ["de-DE", 1],
    // What WebKitGTK says when Linux has no language set (LANG=C.UTF-8).
    ["C", 1],
  ])("is right for %s", (language, day) => {
    vi.spyOn(navigator, "language", "get").mockReturnValue(language);
    expect(firstWeekday()).toBe(day);
  });
});

describe("calendarOf", () => {
  // December 24, 2026 is a Thursday.
  const days = daysTo("2026-12-24", 371, (i) => (i === 370 ? 5000 : i % 5 === 0 ? 0 : i));

  it("ends with today in the last week, and starts each week on the first weekday", () => {
    const calendar = calendarOf(days, 10, 1);
    const last = calendar.cells.at(-1);
    expect(last).toMatchObject({ date: "2026-12-24", week: 9, row: 3 });
    // Nine whole weeks, and Monday to Thursday of this one.
    expect(calendar.cells).toHaveLength(9 * 7 + 4);
    expect(calendar.cells[0]).toMatchObject({ date: "2026-10-19", week: 0, row: 0 });
    expect(calendar.weekdays).toEqual(["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]);
    expect(calendarOf(days, 10, 0).cells.at(-1)).toMatchObject({ week: 9, row: 4 });
  });

  it("keeps a whole year in 53 weeks", () => {
    const { cells } = calendarOf(days, 53, 1);
    expect(Math.min(...cells.map((c) => c.week))).toBe(0);
    expect(Math.max(...cells.map((c) => c.week))).toBe(52);
  });

  it("goes by the busy days, so a record doesn't fade the others", () => {
    const { cells } = calendarOf(days, 53, 1);
    expect(cells.filter((c) => c.words === 0).every((c) => c.level === 0)).toBe(true);
    expect(cells.at(-2)?.level).toBe(4);
  });

  it("shows no first day as a busy one", () => {
    const first = (n: number) =>
      calendarOf(
        daysTo("2026-12-24", 20, (i) => (i >= 20 - n ? 3 : 0)),
        3,
      ).cells.at(-1)?.level;
    expect(first(1)).toBe(2);
    expect(first(5)).toBe(4);
  });

  it("names months where they start, never two on top of each other", () => {
    const { months } = calendarOf(days, 53, 1);
    expect(months.length).toBeGreaterThan(10);
    for (const [i, month] of months.entries()) {
      const before = months[i - 1];
      if (before !== undefined) expect(month.week - before.week).toBeGreaterThanOrEqual(3);
    }
  });

  it("is empty without days", () => {
    expect(calendarOf([], 53).cells).toEqual([]);
  });
});

describe("monthTotals", () => {
  it("sums up months with words", () => {
    const days = daysTo("2026-12-02", 34, (i) => (i < 2 ? 0 : 10));
    expect(monthTotals(days)).toEqual([
      { name: "November 2026", words: 300 },
      { name: "December 2026", words: 20 },
    ]);
  });
});

describe("bestDay", () => {
  it("finds the day with the most words", () => {
    expect(bestDay(daysTo("2026-12-24", 5, (i) => (i === 2 ? 90 : 10)))?.words).toBe(90);
    expect(bestDay(daysTo("2026-12-24", 5, () => 0))).toBeUndefined();
  });
});

describe("weeksSince", () => {
  it("counts the weeks from the first day with words", () => {
    expect(weeksSince(daysTo("2026-12-24", 365, (i) => (i < 351 ? 0 : 10)))).toBe(3);
    expect(weeksSince(daysTo("2026-12-24", 365, () => 0))).toBe(0);
  });
});

describe("isNew", () => {
  it.each([
    ["nothing yet", () => 0, true],
    ["the first day was yesterday", (i: number) => (i === 98 ? 5 : 0), true],
    ["four weeks, with today", (i: number) => (i >= 72 ? 5 : 0), true],
    ["a day more", (i: number) => (i >= 71 ? 5 : 0), false],
  ])("%s", (_, words, want) => {
    expect(isNew(daysTo("2026-12-24", 100, words))).toBe(want);
  });
});
