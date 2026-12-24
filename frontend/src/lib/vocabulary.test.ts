import { describe, expect, it } from "vitest";
import { heardAs, snippetKind } from "./vocabulary";

describe("heardAs", () => {
  it("splits at commas and drops what's empty", () => {
    expect(heardAs("super base, supa base")).toEqual(["super base", "supa base"]);
    expect(heardAs(" , ")).toEqual([]);
    expect(heardAs("")).toEqual([]);
  });
});

describe("snippetKind", () => {
  it.each([
    ["hello@example.com", "email"],
    ["https://cal.example.com/30min", "link"],
    ["www.example.com", "link"],
    ["+49 30 1234567", "phone"],
    ["Yesterday:\nToday:", "list"],
    ["221B Baker Street, London", "text"],
    ["Write to hello@example.com", "text"],
  ])("%s is %s", (text, kind) => {
    expect(snippetKind(text)).toBe(kind);
  });
});
