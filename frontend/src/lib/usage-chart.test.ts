import { describe, expect, it } from "vitest";
import { chartBars, niceMax } from "./usage-chart";

const days = Array.from({ length: 30 }, (_, i) => ({
  date: `2026-12-${String(i + 1).padStart(2, "0")}`,
  words: i * 10,
  dictations: i,
  audioSeconds: i,
}));

describe("chartBars", () => {
  it.each([
    ["today", 7],
    ["week", 7],
    ["month", 30],
    ["allTime", 30],
  ] as const)("%s shows %i bars, today in full", (period, n) => {
    const bars = chartBars(days, period);
    expect(bars).toHaveLength(n);
    expect(bars.at(-1)).toMatchObject({
      date: "2026-12-30",
      words: 290,
      label: "Today",
      name: "Today, Wednesday, December 30",
      highlight: true,
    });
    expect(bars.filter((b) => b.highlight)).toHaveLength(1);
    expect(bars.at(-2)?.name).toBe("Tuesday, December 29");
  });

  it("labels every day of a week and every 7th of a month", () => {
    expect(chartBars(days, "week").every((b) => b.label !== "")).toBe(true);
    const month = chartBars(days, "month");
    expect(month.filter((b) => b.label !== "").map((b) => b.date)).toEqual([
      "2026-12-02",
      "2026-12-09",
      "2026-12-16",
      "2026-12-23",
      "2026-12-30",
    ]);
  });

  it("copes with fewer days", () => {
    expect(chartBars(days.slice(0, 3), "week")).toHaveLength(3);
  });
});

describe("niceMax", () => {
  it.each([
    [0, 0],
    [7, 10],
    [412, 500],
    [690, 750],
    [900, 1000],
    [150, 200],
    [2400, 2500],
  ])("%i → %i", (max, want) => {
    expect(niceMax(max)).toBe(want);
  });
});
