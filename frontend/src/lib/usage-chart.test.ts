import { describe, expect, it } from "vitest";
import { chartOf, niceTicks } from "./usage-chart";

const days = Array.from({ length: 30 }, (_, i) => ({
  date: `2026-12-${String(i + 1).padStart(2, "0")}`,
  words: i * 10,
  dictations: i,
  audioSeconds: i,
}));
const hours = Array.from({ length: 24 }, (_, h) => h * 2);

describe("chartOf", () => {
  it.each([
    ["week", 7, "Words per day, last 7 days"],
    ["month", 30, "Words per day, last 30 days"],
    ["allTime", 30, "Words per day, last 30 days"],
  ] as const)("%s shows %i days, today in full", (period, n, caption) => {
    const chart = chartOf(period, days, hours);
    expect(chart.caption).toBe(caption);
    expect(chart.bars).toHaveLength(n);
    expect(chart.bars.at(-1)).toMatchObject({
      key: "2026-12-30",
      words: 290,
      label: "Today",
      name: "Today, Wednesday, December 30",
      highlight: true,
    });
    expect(chart.bars.filter((b) => b.highlight)).toHaveLength(1);
    expect(chart.bars.at(-2)?.name).toBe("Tuesday, December 29");
  });

  it("shows today by the hour, this hour in full and none to come", () => {
    const chart = chartOf("today", days, hours, 14);
    expect(chart.caption).toBe("Words by hour, today");
    expect(chart.bars).toHaveLength(24);
    expect(chart.bars.filter((b) => b.label !== "").map((b) => b.label)).toEqual([
      "12 AM",
      "6 AM",
      "12 PM",
      "6 PM",
    ]);
    expect(chart.bars[14]).toMatchObject({ words: 28, name: "2 PM to 3 PM", highlight: true });
    expect(chart.bars.filter((b) => b.highlight)).toHaveLength(1);
    expect(chart.bars.filter((b) => b.future)).toHaveLength(9);
  });

  it("labels every day of a week and every 7th of a month", () => {
    expect(chartOf("week", days, hours).bars.every((b) => b.label !== "")).toBe(true);
    const month = chartOf("month", days, hours).bars;
    expect(month.filter((b) => b.label !== "").map((b) => b.key)).toEqual([
      "2026-12-02",
      "2026-12-09",
      "2026-12-16",
      "2026-12-23",
      "2026-12-30",
    ]);
  });

  it("copes with fewer days", () => {
    expect(chartOf("week", days.slice(0, 3), hours).bars).toHaveLength(3);
  });
});

describe("niceTicks", () => {
  it.each([
    [0, [0]],
    [3, [0, 1, 2, 3]],
    [7, [0, 2, 4, 6, 8]],
    [1, [0, 1]],
    [412, [0, 250, 500]],
    [690, [0, 250, 500, 750]],
    [750, [0, 250, 500, 750]],
    [87, [0, 25, 50, 75, 100]],
    [2400, [0, 1000, 2000, 3000]],
  ])("%i → %j", (max, want) => {
    expect(niceTicks(max)).toEqual(want);
  });
});
