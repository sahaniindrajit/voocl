import { describe, expect, it } from "vitest";
import { clock, cost, count, dayLabel, duration, megabytes, shortDuration } from "./format";

describe("dayLabel", () => {
  const now = new Date(2026, 11, 20, 0, 30).getTime(); // a Sunday, just after midnight
  it.each([
    [new Date(2026, 11, 20, 0, 5), "Today"],
    [new Date(2026, 11, 19, 23, 59), "Yesterday"],
    [new Date(2026, 11, 14, 12, 0), "Monday"],
    [new Date(2026, 10, 3, 12, 0), "November 3"],
    [new Date(2025, 10, 3, 12, 0), "November 3, 2025"],
  ])("%s is %s", (date, want) => {
    expect(dayLabel(date.getTime(), now)).toBe(want);
  });
});

describe("numbers", () => {
  it.each([
    [count(1, "word"), "1 word"],
    [count(1204, "word"), "1,204 words"],
    [duration(1), "1 second"],
    [duration(59.7), "1 minute"],
    [duration(45 * 60), "45 minutes"],
    [duration(59.6 * 60), "1 hour"],
    [duration(3.46 * 3600), "3.5 hours"],
    [shortDuration(12), "12 s"],
    [shortDuration(45 * 60), "45 min"],
    [shortDuration(90 * 60), "1 h 30 min"],
    [shortDuration(120 * 60), "2 h"],
    [shortDuration(12.3 * 3600), "12 h"],
    [clock(0), "0:00"],
    [clock(59.6), "1:00"],
    [clock(3729), "1:02:09"],
    [cost(0), "$0"],
    [cost(0.00002), "under $0.0001"],
    [cost(0.00042), "$0.0004"],
    [cost(1.239), "$1.24"],
    [megabytes(669_600_000), "670"],
  ])("%s", (got, want) => {
    expect(got).toBe(want);
  });
});
