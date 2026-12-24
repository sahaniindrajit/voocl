import { describe, expect, it } from "vitest";
import { appLook, appName, topApps } from "./apps";

describe("appName", () => {
  it.each([
    ["Slack", "Slack"],
    ["Google Chrome", "Chrome"],
    ["Microsoft Outlook", "Outlook"],
    ["Visual Studio Code", "VS Code"],
    ["Microsoft Visual Studio Code", "VS Code"],
    ["Notepad - Untitled", "Notepad"],
    ["Microsoft", "Microsoft"],
    ["", ""],
  ])("%s is %s", (name, want) => {
    expect(appName(name)).toBe(want);
  });
});

describe("appLook", () => {
  it("knows common apps by a part of their name", () => {
    expect(appLook("Slack")).toEqual(appLook("slack.exe"));
    expect(appLook("Google Chrome")).toHaveProperty("icon");
    // The word processor, not every name with "word" in it.
    expect(appLook("1Password")).toHaveProperty("letter", "1");
  });

  it("draws any other app as its first letter, always in the same color", () => {
    const look = appLook("Basecamp");
    expect(look).toHaveProperty("letter", "B");
    expect(appLook("Basecamp")).toEqual(look);
    expect(appLook("")).toHaveProperty("letter", "");
  });
});

describe("topApps", () => {
  it("joins the same app under two names and sums up the rest", () => {
    const apps = [
      { name: "Slack", words: 50 },
      { name: "Google Chrome", words: 40 },
      { name: "Chrome", words: 30 },
      { name: "Notion", words: 5 },
      { name: "", words: 2 },
    ];
    expect(topApps(apps, 2)).toEqual({
      shown: [
        { name: "Chrome", words: 70 },
        { name: "Slack", words: 50 },
      ],
      rest: { apps: 2, words: 7 },
    });
    expect(topApps([], 5)).toEqual({ shown: [], rest: { apps: 0, words: 0 } });
  });
});
