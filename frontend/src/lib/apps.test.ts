import { describe, expect, it } from "vitest";
import { appLook, appName, logoNames, topApps } from "./apps";

describe("appName", () => {
  it.each([
    ["Slack", "Slack"],
    ["Google Chrome", "Chrome"],
    ["Microsoft Outlook", "Outlook"],
    ["Visual Studio Code", "VS Code"],
    ["Microsoft Visual Studio Code", "VS Code"],
    ["Notepad - Untitled", "Notepad"],
    ["Microsoft", "Microsoft"],
    ["Open-source BYOK voice dictation", "Voocl"],
    ["WhatsApp.Root", "WhatsApp"],
    ["herdr-app", "Herdr"],
    ["zen", "Zen"],
    ["iTerm2", "iTerm2"],
    [".app", ".app"],
    ["", ""],
  ])("%s is %s", (name, want) => {
    expect(appName(name)).toBe(want);
  });
});

describe("appLook", () => {
  it("knows common apps by a part of their name", () => {
    expect(appLook("Slack")).toEqual(appLook("slack.exe"));
    expect(appLook("Google Chrome")).toHaveProperty("logo", "chrome");
    expect(appLook("Microsoft Word")).toHaveProperty("logo", "word");
    expect(appLook("Visual Studio Code")).toHaveProperty("logo", "vscode");
    // Black logos turn white in dark.
    expect(appLook("Cursor")).toEqual({ logo: "cursor", mono: true });
  });

  it.each(["WordPad", "Visual Studio", "Chromium", "Search", "Marco", "Mail", "Zoomit"])(
    "doesn't give %s the logo of another app",
    (name) => {
      expect(appLook(name)).toHaveProperty("letter");
    },
  );

  it("has a file for every logo, and a use for every file", () => {
    const files = Object.keys(import.meta.glob("../assets/apps/*.svg")).map((path) =>
      path.replace(/^.*\/|\.svg$/g, ""),
    );
    expect([...logoNames].sort()).toEqual(files.sort());
  });

  it("draws any other app as its first letter, always in the same color", () => {
    const look = appLook("Bluebird");
    expect(look).toHaveProperty("letter", "B");
    expect(appLook("Bluebird")).toEqual(look);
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
        { name: "Chrome", words: 70, percent: 55 },
        { name: "Slack", words: 50, percent: 39 },
      ],
      rest: { apps: 2, words: 7 },
    });
    // Rounded one by one, these would be 102.
    const uneven = [47.4, 25.6, 15.6, 6.8, 4.6].map((words, i) => ({
      name: `App ${String(i)}`,
      words,
    }));
    const { shown } = topApps(uneven, 5);
    expect(shown.reduce((sum, a) => sum + a.percent, 0)).toBe(100);
    expect(topApps([], 5)).toEqual({ shown: [], rest: { apps: 0, words: 0 } });
  });
});
