import type { UsageDay } from "@bindings/services";
import { describe, expect, it } from "vitest";
import { afterEach } from "vitest";
import {
  chartOf,
  chartTicks,
  dateKey,
  niceTicks,
  periodChange,
  savedOn,
  tipPlace,
} from "./usage-chart";

const days = Array.from({ length: 30 }, (_, i) => ({
  date: `2026-12-${String(i + 1).padStart(2, "0")}`,
  words: i * 10,
  dictations: i,
  audioSeconds: i,
}));
const hours = Array.from({ length: 24 }, (_, h) => h * 2);
/** The last day of days, at 2 PM. */
const at = (hour: number, day = 30) => new Date(2026, 11, day, hour);
const dec30 = at(14);

describe("chartOf", () => {
  it.each([
    ["week", 7, "Words per day, last 7 days"],
    ["month", 30, "Words per day, last 30 days"],
  ] as const)("%s shows %i days, today in full", (period, n, caption) => {
    const chart = chartOf(period, days, hours, [], dec30);
    expect(chart.caption).toBe(caption);
    expect(chart.bars).toHaveLength(n);
    expect(chart.bars.at(-1)).toMatchObject({
      key: "2026-12-30",
      words: 290,
      name: "Today, Wednesday, December 30",
      highlight: true,
    });
    expect(chart.bars.filter((b) => b.highlight)).toHaveLength(1);
    expect(chart.bars.at(-2)?.name).toBe("Tuesday, December 29");
    expect(chart.ticks.at(-1)).toEqual({ at: (n - 0.5) / n, label: "Today", strong: true });
  });

  it("shows today by the hour, this hour in full and none to come", () => {
    const chart = chartOf("today", days, hours, [], at(14));
    expect(chart.caption).toBe("Words by hour, today");
    expect(chart.bars).toHaveLength(24);
    expect(chart.ticks).toEqual([
      { at: 0, label: "12 AM", strong: false },
      { at: 0.25, label: "6 AM", strong: false },
      { at: 0.5, label: "12 PM", strong: false },
      { at: 0.75, label: "6 PM", strong: false },
      { at: 1, label: "11 PM", strong: false },
    ]);
    expect(chart.bars[14]).toMatchObject({ words: 28, name: "2 PM to 3 PM", highlight: true });
    expect(chart.bars.filter((b) => b.highlight)).toHaveLength(1);
    expect(chart.bars.filter((b) => b.future)).toHaveLength(9);
    // A dashed line marks this hour.
    expect(chart.now).toBe(14.5 / 24);
    expect(chartOf("week", days, hours, [], dec30).now).toBeUndefined();
  });

  it.each([13, 23, 0])("at %i, keeps every 6th hour: Now is on the plot, not under it", (hour) => {
    expect(chartOf("today", days, hours, [], at(hour)).ticks.map((t) => t.label)).toEqual([
      "12 AM",
      "6 AM",
      "12 PM",
      "6 PM",
      "11 PM",
    ]);
  });

  it("labels every day of a week and every 7th of a month", () => {
    expect(chartOf("week", days, hours, [], dec30).ticks).toHaveLength(7);
    const month = chartOf("month", days, hours, [], dec30).ticks;
    expect(month.map((t) => t.label)).toEqual(["Dec 2", "Dec 9", "Dec 16", "Dec 23", "Today"]);
    expect(month[0]?.at).toBe(1.5 / 30);
  });

  describe("at the day's boundary", () => {
    const zone = process.env.TZ;
    afterEach(() => {
      process.env.TZ = zone;
    });

    // A bare YYYY-MM-DD parses as UTC: west of Greenwich, that's the day before.
    it.each(["America/Los_Angeles", "Europe/Berlin", "Pacific/Kiritimati", "UTC"])(
      "names each day as its own date in %s",
      (tz) => {
        process.env.TZ = tz;
        const chart = chartOf("week", days, hours, [], new Date(2026, 11, 30, 23, 59));
        expect(chart.bars.at(-1)?.name).toBe("Today, Wednesday, December 30");
        expect(chart.bars.at(-2)?.name).toBe("Tuesday, December 29");
        expect(chart.ticks.map((t) => t.label)).toEqual([
          "Thu",
          "Fri",
          "Sat",
          "Sun",
          "Mon",
          "Tue",
          "Today",
        ]);
      },
    );

    it("calls no day Today once midnight has passed", () => {
      const chart = chartOf("week", days, hours, [], new Date(2026, 11, 31, 0, 1));
      expect(chart.bars.at(-1)).toMatchObject({ name: "Wednesday, December 30", highlight: false });
      expect(chart.bars.filter((b) => b.highlight)).toHaveLength(0);
      expect(chart.ticks.at(-1)).toMatchObject({ label: "Wed", strong: false });
    });

    it.each([
      [new Date(2026, 11, 23, 0, 0), "2026-12-23"],
      [new Date(2026, 11, 23, 23, 59, 59), "2026-12-23"],
      [new Date(2027, 0, 1, 0, 0), "2027-01-01"],
    ])("dateKey(%s) is the local day %s", (time, want) => {
      expect(dateKey(time)).toBe(want);
    });
  });

  describe("all time", () => {
    // 400 days, one word each, ending December 30.
    const year = Array.from({ length: 400 }, (_, i) => ({
      date: dateKey(new Date(2026, 11, 30 - 399 + i)),
      words: 1,
      dictations: 1,
      audioSeconds: 1,
    }));

    it("shows the last 12 months, this one in full", () => {
      const chart = chartOf("allTime", days, hours, year, dec30);
      expect(chart.caption).toBe("Words per month, last 12 months");
      expect(chart.unit).toBe("Words per month");
      expect(chart.bars).toHaveLength(12);
      expect(chart.bars[0]).toMatchObject({ key: "2026-01", words: 31, name: "January 2026" });
      expect(chart.bars[1]).toMatchObject({ words: 28, highlight: false });
      expect(chart.bars.at(-1)).toMatchObject({ key: "2026-12", words: 30, highlight: true });
      expect(chart.ticks.at(-1)).toEqual({ at: 11.5 / 12, label: "Dec", strong: true });
    });

    it("copes with no days", () => {
      expect(chartOf("allTime", [], hours, [], dec30).bars).toEqual([]);
    });
  });

  it("copes with fewer days", () => {
    expect(chartOf("week", days.slice(0, 3), hours, [], dec30).bars).toHaveLength(3);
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

describe("chartTicks", () => {
  it.each([
    [0, [0]],
    // A tenth more on top, so the tallest bar stays clear of the top line.
    [412, [0, 250, 500]],
    [480, [0, 200, 400, 600]],
    [750, [0, 250, 500, 750, 1000]],
    [107, [0, 50, 100, 150]],
  ])("%i → %j", (max, want) => {
    expect(chartTicks(max)).toEqual(want);
  });
});

describe("periodChange", () => {
  const day = (words: number, audioSeconds: number): UsageDay => ({
    date: "2026-12-01",
    words,
    dictations: 1,
    audioSeconds,
  });
  // 50 words take 75 s to type; spoken in 15 s, they save a minute.
  const saving = (minutes: number) => day(minutes * 50, minutes * 15);
  const week = (d: UsageDay) => Array.from({ length: 7 }, () => d);
  const month = (d: UsageDay) => Array.from({ length: 30 }, () => d);
  it.each([
    ["30 days against the 30 before", 30, [...month(saving(2)), ...month(saving(1))], -30 * 60],
    ["under 60 days for 30", 30, [...week(saving(1)), ...month(saving(1))], undefined],
    ["more than the week before", 7, [...week(saving(1)), ...week(saving(2))], 7 * 60],
    ["less", 7, [...week(saving(2)), ...week(saving(1))], -7 * 60],
    ["nothing the week before", 7, [...week(day(0, 0)), ...week(saving(1))], undefined],
    [
      "under 14 days",
      7,
      week(saving(1))
        .slice(0, 6)
        .concat(week(saving(1))),
      undefined,
    ],
  ])("%s", (_, n, days, want) => {
    const got = periodChange(days, n);
    if (want === undefined) expect(got).toBeUndefined();
    else expect(got).toBeCloseTo(want);
  });
});

describe("savedOn", () => {
  it.each([
    ["no day", undefined, undefined],
    [
      "40 words in 30 s of speech",
      { date: "2026-12-29", words: 40, dictations: 1, audioSeconds: 30 },
      30,
    ],
    [
      "more speech than typing",
      { date: "2026-12-29", words: 4, dictations: 1, audioSeconds: 30 },
      0,
    ],
  ])("%s", (_, day, want) => {
    expect(savedOn(day)).toBe(want);
  });
});

describe("tipPlace", () => {
  const now = { from: 300, to: 328 };
  it.each([
    ["centers it on its place", { center: 100, width: 140, room: 600 }, 30, false],
    ["keeps it inside on the left", { center: 20, width: 140, room: 600 }, 0, false],
    ["keeps it inside on the right", { center: 590, width: 140, room: 600 }, 460, false],
    ["leaves Now where it's far", { center: 100, width: 140, room: 600, now }, 30, false],
    ["leaves Now 8 px clear of it", { center: 222, width: 140, room: 600, now }, 152, false],
    ["hides Now within 8 px of it", { center: 223, width: 140, room: 600, now }, 153, true],
    ["hides Now under it", { center: 314, width: 140, room: 600, now }, 244, true],
    ["hides Now within 8 px after it", { center: 405, width: 140, room: 600, now }, 335, true],
    ["leaves Now 8 px clear after it", { center: 406, width: 140, room: 600, now }, 336, false],
  ])("%s", (_, place, left, hidesNow) => {
    expect(tipPlace({ gap: 8, ...place })).toEqual({ left, hidesNow });
  });
});
