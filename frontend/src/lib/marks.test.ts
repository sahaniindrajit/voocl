import { describe, expect, it } from "vitest";
import { marks, startNear } from "./marks";

describe("marks", () => {
  const found = (text: string, search: string) =>
    marks(text, search)
      .map((r) => (r.found ? `[${r.text}]` : r.text))
      .join("");

  it.each([
    ["Fix the fix", "fix", "[Fix] the [fix]"],
    ["aaa", "aa", "[aa]a"],
    ["no match", "xyz", "no match"],
    ["anything", "", "anything"],
    ["İstanbul trip", "trip", "İstanbul [trip]"],
  ])("finds in %j what's searched for, %j", (text, search, want) => {
    expect(found(text, search)).toBe(want);
  });
});

describe("startNear", () => {
  const long = `${"word ".repeat(60)}needle and more`;

  it("starts a little before a place far into the text", () => {
    const text = startNear(long, "needle");
    expect(text).toMatch(/^…word .*needle and more$/);
    expect(text.length).toBeLessThan(100);
  });

  it("leaves the text alone when the place is near its start, or there's none", () => {
    expect(startNear(`needle ${long}`, "needle")).toBe(`needle ${long}`);
    expect(startNear(long, "nothing")).toBe(long);
  });
});
