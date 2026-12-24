import { describe, expect, it } from "vitest";
import { heardAs } from "./vocabulary";

describe("heardAs", () => {
  it("splits at commas and drops what's empty", () => {
    expect(heardAs("super base, supa base")).toEqual(["super base", "supa base"]);
    expect(heardAs(" , ")).toEqual([]);
    expect(heardAs("")).toEqual([]);
  });
});
