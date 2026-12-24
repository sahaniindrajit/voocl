import { act, cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { DesktopStatus } from "@bindings/internal/hotkey";
import { State } from "@bindings/internal/localmodel";
import { Permission } from "@bindings/internal/paste";
import { Mode, Style, Theme } from "@bindings/internal/settings";
import type { Dictation } from "@bindings/services";
import App from "./App";
import { createFakeApp } from "./test/fake-app";

const app = await vi.hoisted(async () => {
  const { createFakeApp } = await import("./test/fake-app");
  return createFakeApp();
});
vi.mock("@wailsio/runtime", () => app.runtime);
vi.mock("@bindings/services", () => app.services);

/** Usage totals with nothing dictated. */
const nothing = {
  dictations: 0,
  words: 0,
  audioSeconds: 0,
  costUsd: 0,
  wordsPerMinute: 0,
  savedSeconds: 0,
};

/** The rest of a usage summary, without a year, a streak or apps. */
const noHistory = {
  year: [],
  streak: { current: 0, longest: 0, activeDays: 0 },
  apps: [],
};

function dictation(id: number, text: string): Dictation {
  return {
    id,
    text,
    raw: `um ${text}`,
    app: "Slack",
    createdAt: Date.now(),
    mode: Mode.ModeOpenAI,
    style: Style.StyleClean,
    transcribeModel: "gpt-transcribe",
    cleanupModel: "gpt-6-luna",
    audioSeconds: 3,
    costUsd: 0.0005,
    words: 3,
    latencyMs: 800,
  };
}

/** A shortcut the fake Go side reports as pressed: at once, or once press is called. */
function pressed(shortcut: string) {
  return Object.assign(Promise.resolve({ shortcut, usedFor: "" }), { cancel: () => undefined });
}
function pressLater() {
  const press = Promise.withResolvers<{ shortcut: string; usedFor: string }>();
  app.services.Settings.CaptureShortcut.mockReturnValueOnce(
    Object.assign(press.promise, { cancel: () => undefined }),
  );
  return (shortcut = "Ctrl+Alt") => {
    act(() => {
      press.resolve({ shortcut, usedFor: "" });
    });
  };
}

/** Continue in the setup's bar, once it's on. */
async function goOn(user: ReturnType<typeof userEvent.setup>) {
  const next = within(screen.getByRole("contentinfo")).getByRole("button", { name: "Continue" });
  await waitFor(() => {
    expect(next).toHaveProperty("disabled", false);
  });
  await user.click(next);
}

async function open(page: string) {
  window.location.hash = page;
  render(<App />);
  await screen.findByRole("heading", { level: 1 });
  return userEvent.setup();
}

beforeAll(() => {
  // Radix uses these; jsdom doesn't have them.
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  Element.prototype.scrollIntoView = () => undefined;
  Element.prototype.hasPointerCapture = () => false;
});

beforeEach(() => {
  Object.assign(app.data, createFakeApp().data);
  vi.clearAllMocks();
});
afterEach(cleanup);

describe("history", () => {
  it("shows new dictations, searches, and copies", async () => {
    const user = await open("/");
    expect(await screen.findByText(/in any app and start talking/)).toBeTruthy();

    app.data.history = [dictation(2, "Move the launch"), dictation(1, "Book the dentist")];
    act(() => {
      app.emit("history:changed");
    });
    expect(await screen.findAllByRole("article")).toHaveLength(2);

    await user.type(screen.getByRole("searchbox"), "dentist");
    await waitFor(() => {
      expect(screen.getAllByRole("article")).toHaveLength(1);
    });
    await user.click(screen.getByRole("button", { name: "Copy" }));
    expect(app.services.History.Copy).toHaveBeenCalledWith(1);
    // A check and "Copied" say it worked, instead of a message.
    expect((await screen.findByRole("status")).textContent).toBe("Copied");

    await user.click(screen.getByRole("button", { name: /^More for the dictation/ }));
    await user.click(await screen.findByRole("menuitem", { name: "Details" }));
    // What was said before cleanup, with the word it took out struck through.
    expect(screen.getByText("um").tagName).toBe("S");
    expect(screen.getByText("Slack")).toBeTruthy();

    await user.click(screen.getByRole("button", { name: "Paste again" }));
    expect(app.services.History.Paste).toHaveBeenCalledWith(1);
    await user.click(screen.getByRole("button", { name: /^More for the dictation/ }));
    await user.click(await screen.findByRole("menuitem", { name: "Delete" }));
    expect(app.services.History.Delete).toHaveBeenCalledWith(1);
  });

  it("says when the last dictation was, and the last 7 days' numbers", async () => {
    const totals = (dictations: number, words: number) => ({
      dictations,
      words,
      audioSeconds: 60,
      costUsd: 0,
      wordsPerMinute: 120,
      savedSeconds: 5400,
    });
    app.services.Usage.Summary.mockResolvedValue({
      today: totals(14, 412),
      week: totals(96, 3104),
      month: totals(96, 3104),
      allTime: totals(96, 3104),
      days: [],
      todayByHour: [],
      ...noHistory,
      pricesUpdated: "2026-12-20",
    });
    app.data.history = [
      { ...dictation(1, "Book the dentist"), createdAt: Date.now() - 12 * 60_000 },
    ];
    await open("/");
    // Under the greeting, a time rather than a second set of numbers.
    expect(await screen.findByText("Last dictation 12 min ago")).toBeTruthy();
    // One timeframe, named once, for the three figures.
    expect(screen.getByRole("heading", { name: "Last 7 days" })).toBeTruthy();
    expect(screen.getByText("3,104")).toBeTruthy();
    expect(screen.getByText("1 h 30 min")).toBeTruthy();
  });

  it("waits on the speed, and keeps the next steps, for the first few dictations", async () => {
    const totals = (dictations: number, words: number, savedSeconds: number) => ({
      dictations,
      words,
      audioSeconds: 10,
      costUsd: 0,
      wordsPerMinute: 90,
      savedSeconds,
    });
    const summary = (dictations: number, words: number, savedSeconds: number) => ({
      today: totals(dictations, words, savedSeconds),
      week: totals(dictations, words, savedSeconds),
      month: totals(dictations, words, savedSeconds),
      allTime: totals(dictations, words, savedSeconds),
      days: [],
      todayByHour: [],
      ...noHistory,
      pricesUpdated: "2026-12-20",
    });
    app.services.Usage.Summary.mockResolvedValue(summary(2, 20, 30));
    app.data.history = [dictation(1, "Book the dentist")];
    await open("/");
    const card = within(await screen.findByRole("region", { name: "Last 7 days" }));
    // Two dictations say little about speed: an em dash in pencil, "Not yet" for screen readers,
    // and when it comes, said on the figure's name rather than on a line of its own, so the card
    // is as tall as with the speed.
    expect(card.getByText(/After a few more dictations/)).toBeTruthy();
    expect(card.getByText("—").className).toContain("text-pencil");
    expect(card.getByText("Not yet")).toBeTruthy();
    expect(card.queryByText("Soon")).toBeNull();
    expect(card.queryByText("–")).toBeNull();
    expect(document.querySelectorAll("section[aria-label='Last 7 days'] dd")).toHaveLength(3);
    expect(card.queryByText("90")).toBeNull();
    expect(card.getByText("<1 min")).toBeTruthy();
    // The ways to the dictionary and snippets stay under the history for now.
    expect(screen.getByRole("navigation", { name: "Next steps" })).toBeTruthy();

    cleanup();
    app.services.Usage.Summary.mockResolvedValue(summary(12, 400, 900));
    await open("/");
    const later = within(await screen.findByRole("region", { name: "Last 7 days" }));
    expect(later.getByText("90")).toBeTruthy();
    expect(later.getByText("15 min")).toBeTruthy();
    expect(later.queryByText(/After a few more dictations/)).toBeNull();
    expect(screen.queryByRole("navigation", { name: "Next steps" })).toBeNull();
  });

  it("shows the last 7 days' figures alike, with the chart left to Usage", async () => {
    await open("/");
    const card = await screen.findByRole("region", { name: "Last 7 days" });
    expect(within(card).getAllByRole("definition")).toHaveLength(3);
    expect(within(card).queryByRole("img")).toBeNull();
  });

  it("welcomes a first run, after a skipped setup, with things to try", async () => {
    app.services.Usage.Summary.mockResolvedValue({
      today: nothing,
      week: nothing,
      month: nothing,
      allTime: nothing,
      days: [],
      todayByHour: [],
      ...noHistory,
      pricesUpdated: "2026-12-20",
    });
    await open("/");
    expect(await screen.findByRole("heading", { level: 1, name: "You’re set up" })).toBeTruthy();
    expect(screen.getByText("Try your first dictation here, or in any app")).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Try saying" })).toBeTruthy();
    // Two sentences, each as you'd say it, nothing struck, then what Voocl writes.
    const tries = within(screen.getByRole("region", { name: "Start dictating" })).getAllByRole(
      "listitem",
    );
    expect(tries).toHaveLength(2);
    expect(tries[0]?.textContent).toBe(
      "“Um, can we move the call to Tuesday, no wait, Thursday?”→ Voocl writes Can we move the call to Thursday?",
    );
    expect(screen.queryByRole("deletion")).toBeNull();
    expect(document.querySelector("main s")).toBeNull();
    // The box says to click it first, then shows the keys to hold.
    const box = screen.getByRole("textbox", { name: "Try it here" });
    expect(box.getAttribute("aria-describedby")).toBeTruthy();
    expect(screen.getByText("Click here to try it")).toBeTruthy();
    box.focus();
    expect((await screen.findByText(/and speak$/)).textContent).toMatch(
      /^Hold Ctrl\s*Alt and speak$/,
    );
    expect(screen.queryByRole("heading", { name: "Last 7 days" })).toBeNull();
    // Where to go next: two cards.
    const next = within(screen.getByRole("navigation", { name: "Next steps" }));
    expect(next.getByRole("link", { name: /Add names to the dictionary/ })).toBeTruthy();
    expect(next.getByRole("link", { name: /Add a snippet/ })).toBeTruthy();
  });

  it("says across the page that dictation is paused without a key", async () => {
    app.data.state.hasOpenaiKey = false;
    await open("/");
    // The banner's own sentence: an empty history's box says only that dictation is paused.
    const banner = await screen.findByText(/^Dictation is paused:/);
    expect(banner.closest("[role=status]")?.textContent).toContain("add your OpenAI key");
    expect(screen.getByRole("link", { name: "Add key" }).getAttribute("href")).toContain(
      "/settings/transcription",
    );
    cleanup();
    app.data.state.hasOpenaiKey = true;
    await open("/");
    expect(screen.queryByText(/Dictation is paused/)).toBeNull();
  });

  it("waits for the key in the first-run card while dictation is paused", async () => {
    app.data.state.hasOpenaiKey = false;
    app.services.Usage.Summary.mockResolvedValue({
      today: nothing,
      week: nothing,
      month: nothing,
      allTime: nothing,
      days: [],
      todayByHour: [],
      ...noHistory,
      pricesUpdated: "2026-12-20",
    });
    await open("/");
    const card = within(await screen.findByRole("region", { name: "Start dictating" }));
    // The banner says what's missing and leads, so the card's heading doesn't repeat it: it
    // says what comes after, in pencil, its keys muted.
    const heading = card.getByRole("heading", { level: 2 });
    expect(heading.textContent).toMatch(/^Then hold Ctrl\s*Alt in any app$/);
    expect(heading.className).toContain("text-pencil");
    const box = card.getByRole("textbox", { name: "Try it here" });
    expect(box).toHaveProperty("disabled", true);
    // The banner asks for the key, so the box and the line under the title don't repeat it.
    expect(card.getByText("Dictation is paused").id).toBe(box.getAttribute("aria-describedby"));
    expect(screen.queryByText(/key to try it here/)).toBeNull();
    // Nothing dictated and no key: the page says one step is left.
    expect(screen.getByRole("heading", { level: 1, name: "One step left" })).toBeTruthy();
    expect(screen.getByText("Try your first dictation here, or in any app")).toBeTruthy();
    expect(screen.queryByText(/key to start dictating/)).toBeNull();
    // The banner and the sidebar's card both lead to the key.
    expect(screen.getByRole("link", { name: "Add key" })).toBeTruthy();
    expect(screen.getByRole("button", { name: /No OpenAI key.*Add key/ })).toBeTruthy();
    expect(screen.queryByText("Fix in Settings")).toBeNull();
  });

  it("waits for the speech model in the first-run card", async () => {
    app.data.state.settings.mode = Mode.ModeLocal;
    app.services.Model.Status.mockResolvedValue({
      state: State.StateDownloading,
      done: 308e6,
      total: 670e6,
    });
    app.services.Usage.Summary.mockResolvedValue({
      today: nothing,
      week: nothing,
      month: nothing,
      allTime: nothing,
      days: [],
      todayByHour: [],
      ...noHistory,
      pricesUpdated: "2026-12-20",
    });
    try {
      const user = await open("/");
      const card = within(await screen.findByRole("region", { name: "Start dictating" }));
      // Dictating would fail until the model is there, so the box is off and says how far it got,
      // and the page that it's on its way.
      expect(await card.findByText("Speech model downloading…")).toBeTruthy();
      expect(card.getByText("45%")).toBeTruthy();
      expect(screen.getByRole("heading", { level: 1, name: "Almost ready" })).toBeTruthy();
      expect(screen.getByText("The speech model is downloading")).toBeTruthy();
      const box = card.getByRole("textbox", { name: "Try it here" });
      expect(box).toHaveProperty("disabled", true);
      expect(
        card.getByRole("progressbar", { name: "Speech model" }).getAttribute("aria-valuenow"),
      ).toBe("45");
      // Paused, it says so, and resumes right there, not in Settings.
      act(() => {
        app.emit("model:download", { state: State.StateMissing, done: 308e6, total: 670e6 });
      });
      expect(card.getByText("Speech model paused at 45%")).toBeTruthy();
      // Over the same line as while downloading, stalled where it stopped.
      const stalled = card.getByRole("progressbar", { name: "Speech model" });
      expect(stalled.getAttribute("aria-valuenow")).toBe("45");
      expect(stalled.getAttribute("aria-valuetext")).toBe("Paused at 45%");
      expect(screen.getByRole("heading", { level: 1, name: "One step left" })).toBeTruthy();
      expect(screen.getByText("Get the speech model to start dictating")).toBeTruthy();
      expect(card.queryByText(/in Settings/)).toBeNull();
      await user.click(card.getByRole("button", { name: "Resume download" }));
      expect(app.services.Model.Download).toHaveBeenCalledOnce();
      // Never started, it offers the download, with its size.
      act(() => {
        app.emit("model:download", { state: State.StateMissing, done: 0, total: 670e6 });
      });
      expect(card.getByText("No speech model yet")).toBeTruthy();
      expect(card.getByRole("button", { name: "Download speech model (670 MB)" })).toBeTruthy();
      // Once it's there, the box is on.
      act(() => {
        app.emit("model:download", { state: State.StateReady, done: 670e6, total: 670e6 });
      });
      expect(box).toHaveProperty("disabled", false);
      expect(card.getByText("Click here to try it")).toBeTruthy();
    } finally {
      app.services.Model.Status.mockImplementation(() =>
        Promise.resolve({ state: State.StateMissing, done: 0, total: 670e6 }),
      );
    }
  });

  it("shows a text's own lines, at most two, until it's opened", async () => {
    app.data.history = [dictation(1, "Notes:\n\n- Freeze the copy\n- Ask support")];
    // jsdom doesn't lay out text: here every paragraph is taller than two lines.
    Object.defineProperty(HTMLParagraphElement.prototype, "scrollHeight", {
      configurable: true,
      get: () => 60,
    });
    try {
      const user = await open("/");
      const entry = await screen.findByRole("article");
      // Real line breaks, without the blank ones; no symbol stands in for them.
      expect(entry.querySelector("p")?.textContent).toBe(
        "Notes:\n- Freeze the copy\n- Ask support",
      );
      expect(within(entry).queryByRole("img", { name: "new line" })).toBeNull();
      // Show more ends the line under the text, after its words and what was cut.
      const more = await screen.findByRole("button", { name: "Show more" });
      expect(more.parentElement?.textContent).toMatch(/3 words1 word cut\s*Show more/);
      await user.click(more);
      expect(screen.getByRole("button", { name: "Show less" })).toBeTruthy();
      expect(screen.getByRole("article").querySelector("p")?.textContent).toBe(
        "Notes:\n\n- Freeze the copy\n- Ask support",
      );
    } finally {
      Reflect.deleteProperty(HTMLParagraphElement.prototype, "scrollHeight");
    }
  });
});

describe("usage", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("draws the words of each day in the period", async () => {
    // The days end on December 30, which is today.
    vi.useFakeTimers({ toFake: ["Date"], now: new Date(2026, 11, 30, 14) });
    const totals = {
      dictations: 1,
      words: 10,
      audioSeconds: 6,
      costUsd: 0,
      wordsPerMinute: 100,
      savedSeconds: 60,
    };
    const days = Array.from({ length: 30 }, (_, i) => ({
      date: `2026-12-${String(i + 1).padStart(2, "0")}`,
      words: i === 29 ? 412 : 10,
      dictations: 1,
      audioSeconds: 6,
    }));
    app.services.Usage.Summary.mockResolvedValue({
      today: totals,
      week: totals,
      month: totals,
      allTime: totals,
      days,
      todayByHour: Array.from({ length: 24 }, (_, h) => (h === 0 ? 40 : 0)),
      ...noHistory,
      pricesUpdated: "2026-12-20",
    });
    const user = await open("/usage");
    const week = await screen.findByRole("group", { name: /^Words per day/ });
    expect(within(week).getAllByRole("button")).toHaveLength(7);
    expect(
      within(week).getByRole("button", { name: "Today, Wednesday, December 30: 412 words" }),
    ).toBeTruthy();
    expect(
      within(week).getByRole("button", { name: "Tuesday, December 29: 10 words" }),
    ).toBeTruthy();
    // Pointing at a bar shows its words on one line in a band of its own over the plot; what
    // a bar counts stays.
    await user.hover(within(week).getByRole("button", { name: /^Tuesday, December 29/ }));
    expect(screen.getByText("Tuesday, December 29").parentElement?.textContent).toBe(
      "Tuesday, December 2910 words",
    );
    expect(screen.getByText("Words per day").className).not.toContain("opacity-0");
    await user.unhover(within(week).getByRole("button", { name: /^Tuesday, December 29/ }));
    // 11 min saved in the last 7 days against 1 min in the 7 before.
    expect(screen.getByText(/10 min more than the 7 days before/)).toBeTruthy();

    await user.click(screen.getByRole("tab", { name: "30 days" }));
    const month = await screen.findByRole("group", { name: /^Words per day, last 30 days/ });
    expect(within(month).getAllByRole("button")).toHaveLength(30);
    // Nothing to compare 30 days with: the line says so, and keeps its place.
    expect(screen.queryByText(/than the 7 days before/)).toBeNull();
    expect(screen.getByText("Not enough history to compare")).toBeTruthy();

    // Today is by the hour, and the caption says so.
    await user.click(screen.getByRole("tab", { name: "Today" }));
    const today = await screen.findByRole("group", { name: "Words by hour, today: 40 words" });
    // Today's line under the time saved says it's so far, and what yesterday saved in all.
    expect(screen.getByText("So far today · Yesterday: <1 min")).toBeTruthy();
    // The period is on the tabs; the card names only what a bar counts.
    expect(screen.queryByRole("heading", { name: "Today" })).toBeNull();
    expect(screen.getByText("Words by hour")).toBeTruthy();
    expect(within(today).getAllByRole("button")).toHaveLength(24);
    expect(within(today).getByRole("button", { name: "12 AM to 1 AM: 40 words" })).toBeTruthy();
    // "Now" is at the top of this hour's line, so every 6th hour keeps its label under the plot.
    expect(screen.getByText("Now")).toBeTruthy();
    expect(screen.getAllByText("12 PM")).toHaveLength(1);
    // Midnight is named once, on the left; the right edge is the last hour's.
    expect(screen.getAllByText("12 AM")).toHaveLength(1);
    expect(screen.getByText("11 PM")).toBeTruthy();
  });
});

describe("activity", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("says a day's words with the arrow keys, the streaks and the top apps", async () => {
    vi.useFakeTimers({ toFake: ["Date"], now: new Date(2026, 11, 30, 14) });
    const day = (date: string, words: number) => ({
      date,
      words,
      dictations: 1,
      audioSeconds: 6,
    });
    app.services.Usage.Summary.mockResolvedValue({
      today: nothing,
      week: nothing,
      month: nothing,
      allTime: nothing,
      days: [],
      todayByHour: [],
      year: [day("2026-12-28", 900), day("2026-12-29", 0), day("2026-12-30", 120)],
      streak: { current: 1, longest: 12, activeDays: 40 },
      apps: [
        { name: "Google Chrome", dictations: 3, words: 750 },
        { name: "Slack", dictations: 1, words: 250 },
      ],
      pricesUpdated: "2026-12-20",
    });
    const user = await open("/usage");
    const activity = within(await screen.findByRole("region", { name: "Activity" }));
    act(() => {
      activity.getByRole("group").focus();
    });
    await user.keyboard("{ArrowDown}");
    expect(activity.getByRole("status").textContent).toBe("Wednesday, December 30: 120 words");
    await user.keyboard("{ArrowUp}{ArrowUp}");
    expect(activity.getByRole("status").textContent).toBe("Monday, December 28: 900 words");
    expect(activity.getByText("12 days")).toBeTruthy();
    expect(activity.getAllByText("900 words").length).toBeGreaterThan(0);
    const apps = within(screen.getByRole("region", { name: "Where you dictate" }));
    expect(apps.getAllByRole("listitem").map((li) => li.textContent)).toEqual([
      "Chrome75%, 750 words",
      "Slack25%, 250 words",
    ]);
  });
});

describe("style", () => {
  it("chooses a style for one app and goes back", async () => {
    const user = await open("/style");
    // With no app yet, one row of the group says so, with adding on its right; adding is that
    // row's, in every state, and nowhere else.
    const none = await screen.findByText("No apps yet");
    const add = await screen.findByRole("combobox", { name: "Add an app style" });
    expect(none.closest(".border-outline")).not.toBeNull();
    expect(none.parentElement).toBe(add.parentElement);
    expect(screen.getAllByRole("combobox", { name: "Add an app style" })).toHaveLength(1);
    await user.click(add);
    await user.click(await screen.findByRole("option", { name: "Slack" }));
    // Once there's an app, "No apps yet" goes and adding is the last row, after it.
    expect(screen.queryByText("No apps yet")).toBeNull();
    const rows = screen
      .getByRole("combobox", { name: "Style in Slack" })
      .closest(".border-outline");
    expect(
      rows?.lastElementChild?.contains(screen.getByRole("combobox", { name: "Add an app style" })),
    ).toBe(true);
    await user.click(await screen.findByRole("combobox", { name: "Style in Slack" }));
    await user.click(await screen.findByRole("option", { name: "Raw" }));
    await waitFor(() => {
      expect(app.data.state.settings.appStyles).toEqual([
        { app: "slack.exe", name: "Slack", style: Style.StyleRaw },
      ]);
    });
    await user.click(screen.getByRole("button", { name: "Use the normal style in Slack" }));
    await waitFor(() => {
      expect(app.data.state.settings.appStyles).toEqual([]);
    });
  });

  it("shows what needs AI as off in Local mode, and where to change it", async () => {
    app.data.state.settings.mode = Mode.ModeLocal;
    await open("/style");
    const controls = [...screen.getAllByRole("combobox"), ...screen.getAllByRole("switch")];
    expect(controls.length).toBeGreaterThan(0);
    // Every control that's off looks off the same way: at half strength, not allowed.
    for (const control of [...controls, screen.getByRole("radio", { name: "Formal" })]) {
      expect(control).toHaveProperty("disabled", true);
      expect(control.className).toContain("disabled:opacity-50");
      expect(control.className).toContain("disabled:cursor-not-allowed");
    }
    // Formal says why in its own line, and points to it; one notice, under the styles, names
    // everything else that's off, once.
    expect(screen.getByText(/^App styles, translation and programming need/)).toBeTruthy();
    expect(screen.queryByText(/^Formal, app styles/)).toBeNull();
    const reason = screen.getByText("needs an OpenAI or Claude key");
    expect(screen.getByRole("radio", { name: "Formal" }).getAttribute("aria-describedby")).toBe(
      reason.id,
    );
    // Clean shows only what Local's rules take out: filler words and a repeat, no correction.
    const struck = [...document.querySelectorAll("s")].map((el) => el.firstChild?.textContent);
    expect(struck).toEqual(["Um,", "we", "uh"]);
    expect(screen.getByText("Without filler words, repeats and false starts")).toBeTruthy();
    const links = screen.getAllByRole("link", { name: "Change mode" });
    expect(links).toHaveLength(1);
    expect(links[0]?.getAttribute("href")).toContain("/settings/transcription");
  });
});

describe("settings", () => {
  it("has tabs, and opens the one in the address", async () => {
    const user = await open("/settings");
    expect(screen.getByRole("tab", { name: "General", selected: true })).toBeTruthy();
    expect(screen.getByRole("switch", { name: "Sounds" })).toBeTruthy();
    expect(screen.queryByRole("radio", { name: /^Claude/ })).toBeNull();

    await user.click(screen.getByRole("tab", { name: "Shortcuts" }));
    expect(window.location.hash).toBe("#/settings/shortcuts");
    expect(screen.getAllByRole("button", { name: /for push-to-talk$/ }).length).toBeGreaterThan(0);
    expect(screen.queryByRole("switch", { name: "Sounds" })).toBeNull();

    cleanup();
    await open("/settings/about");
    expect(screen.getByRole("tab", { name: "About", selected: true })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Source code" })).toBeTruthy();
  });

  it("chooses a theme, and goes back to the system's", async () => {
    const user = await open("/settings");
    const root = document.documentElement;
    expect(root.dataset.theme).toBeUndefined();
    await user.click(screen.getByRole("radio", { name: "Dark" }));
    await waitFor(() => {
      expect(root.dataset.theme).toBe("dark");
    });
    expect(app.data.state.settings.theme).toBe(Theme.ThemeDark);
    // The sidebar's button switches to the other one.
    await user.click(screen.getByRole("button", { name: "Switch to light" }));
    await waitFor(() => {
      expect(root.dataset.theme).toBe("light");
    });
    await user.click(screen.getByRole("radio", { name: "System" }));
    await waitFor(() => {
      expect(root.dataset.theme).toBeUndefined();
    });
  });

  it("tests the microphone in place of the description", async () => {
    const user = await open("/settings");
    expect(screen.getByText("Used for every dictation")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Test" }));
    // The level takes the description's line; the same button stops it.
    expect(screen.getByLabelText("Sound level")).toBeTruthy();
    expect(screen.queryByText("Used for every dictation")).toBeNull();
    await user.click(screen.getByRole("button", { name: "Stop" }));
    expect(screen.getByText("Used for every dictation")).toBeTruthy();
  });

  it("goes from the sidebar's card to the field that fixes it", async () => {
    app.data.state.hasOpenaiKey = false;
    const user = await open("/settings/transcription");
    await user.click(await screen.findByRole("button", { name: /No OpenAI key.*Add key/ }));
    expect(document.activeElement).toBe(screen.getByLabelText("OpenAI API key"));
  });

  it("says how far the model got in the sidebar, in full, and resumes it there", async () => {
    app.data.state.settings.mode = Mode.ModeLocal;
    app.services.Model.Status.mockResolvedValue({
      state: State.StateDownloading,
      done: 308e6,
      total: 670e6,
    });
    try {
      const user = await open("/usage");
      const sidebar = within(screen.getByRole("navigation", { name: "Pages" }));
      // Downloading: the state and the percentage on line 1, a bar instead of the keys on line 2.
      expect(await sidebar.findByText("Downloading model · 45%")).toBeTruthy();
      expect(
        sidebar.getByRole("progressbar", { name: "Speech model" }).getAttribute("aria-valuenow"),
      ).toBe("45");
      expect(sidebar.queryByText("Hold")).toBeNull();
      // No line of the card is ever cut short: each fits its 167 px, measured at the 840 px
      // window's width ("Downloading model · 99%", the longest, is 162 px).
      const card = sidebar.getByText("Downloading model · 45%").closest("[aria-live]");
      expect(card?.querySelector(".truncate")).toBeNull();
      expect(sidebar.getByText("Downloading model · 45%").className).toContain("whitespace-nowrap");
      // Paused: it says so, and resumes from the card, without leaving the page.
      act(() => {
        app.emit("model:download", { state: State.StateMissing, done: 308e6, total: 670e6 });
      });
      await user.click(sidebar.getByRole("button", { name: /Model paused · 45%.*Resume/ }));
      expect(app.services.Model.Download).toHaveBeenCalledOnce();
      expect(screen.getByRole("heading", { level: 1, name: "Usage" })).toBeTruthy();
    } finally {
      app.services.Model.Status.mockImplementation(() =>
        Promise.resolve({ state: State.StateMissing, done: 0, total: 670e6 }),
      );
    }
  });

  it("asks before clearing the history, with how many dictations it holds", async () => {
    app.data.history = [dictation(1, "one"), dictation(2, "two")];
    const user = await open("/settings");
    await user.click(screen.getByRole("button", { name: "Clear history" }));
    const dialog = within(await screen.findByRole("alertdialog"));
    expect(await dialog.findByRole("heading", { name: "Delete all 2 dictations?" })).toBeTruthy();
    expect(app.services.History.Clear).not.toHaveBeenCalled();
    // What stays is its own sentence, kept whole on its line.
    expect(dialog.getByText("Usage totals stay.").className).toContain("whitespace-nowrap");
    // Cancel has the focus; the blue button says what it deletes.
    expect(document.activeElement).toBe(dialog.getByRole("button", { name: "Cancel" }));
    await user.click(dialog.getByRole("button", { name: "Delete 2 dictations" }));
    await waitFor(() => {
      expect(app.services.History.Clear).toHaveBeenCalledOnce();
    });
  });

  it("goes back to the old value if saving fails", async () => {
    const user = await open("/settings");
    app.services.Settings.Update.mockRejectedValueOnce(new Error("Disk full."));
    const sounds = screen.getByRole("switch", { name: "Sounds" });
    await user.click(sounds);
    expect(await screen.findByText("Disk full.")).toBeTruthy();
    await waitFor(() => {
      expect(sounds.getAttribute("aria-checked")).toBe("true");
    });
  });

  it("switches the mode and shows what it needs", async () => {
    const user = await open("/settings/transcription");
    await user.click(screen.getByRole("radio", { name: /^Claude/ }));
    expect(await screen.findByLabelText("Anthropic API key")).toBeTruthy();
    expect(await screen.findByRole("button", { name: "Download" })).toBeTruthy();
    expect(app.data.state.settings.mode).toBe(Mode.ModeClaude);
  });

  it("shows default models as placeholders, and a changed one as its value", async () => {
    app.data.state.defaultModels = {
      openaiTranscribe: "gpt-transcribe",
      openaiCleanup: "gpt-6-luna",
      anthropicCleanup: "claude-haiku-5-5",
    };
    app.data.state.settings.models = {
      openaiTranscribe: "gpt-transcribe",
      openaiCleanup: "my-model",
      anthropicCleanup: "claude-haiku-5-5",
    };
    const user = await open("/settings/transcription");
    await user.click(screen.getByRole("button", { name: "Advanced" }));
    const transcribe = await screen.findByRole("textbox", { name: "Transcription model" });
    expect(transcribe).toHaveProperty("value", "");
    expect(transcribe.getAttribute("placeholder")).toBe("gpt-transcribe");
    expect(screen.getByRole("textbox", { name: "Cleanup model" })).toHaveProperty(
      "value",
      "my-model",
    );
    // Leaving the empty field changes nothing: it's the default already.
    await user.click(transcribe);
    await user.tab();
    expect(app.services.Settings.Update).not.toHaveBeenCalled();
  });

  it("saves a pasted key at once, and offers Save only for a typed one", async () => {
    app.data.state.hasOpenaiKey = false;
    const user = await open("/settings/transcription");
    const field = await screen.findByLabelText("OpenAI API key", { selector: "input" });
    expect(screen.queryByRole("button", { name: "Save key" })).toBeNull();
    // The paste button inside the field is named for what it pastes, as a 28 px target.
    expect(screen.getByRole("button", { name: "Paste key" }).className).toContain("size-7");
    await user.type(field, "sk");
    expect(screen.getByRole("button", { name: "Save key" })).toBeTruthy();
    await user.clear(field);
    app.services.Settings.SaveKey.mockImplementationOnce(() => {
      app.data.state.hasOpenaiKey = true;
      return Promise.resolve();
    });
    await user.click(field);
    await user.paste("sk-pasted ");
    expect(app.services.Settings.SaveKey).toHaveBeenCalledWith("openai", "sk-pasted");
    expect(await screen.findByText("OpenAI key saved")).toBeTruthy();
    // Saved, the row reads like the field's: the same label size and the same note.
    expect(screen.getByText("OpenAI key saved").className).toContain("text-md");
    expect(screen.getByText("Kept in your password store")).toBeTruthy();
  });

  it("shows why a key wasn't saved", async () => {
    app.data.state.hasOpenaiKey = false;
    const user = await open("/settings/transcription");
    app.services.Settings.SaveKey.mockRejectedValueOnce(new Error("Couldn't reach OpenAI."));
    await user.type(screen.getByLabelText("OpenAI API key", { selector: "input" }), "sk-test");
    await user.click(screen.getByRole("button", { name: "Save key" }));
    expect((await screen.findByRole("alert")).textContent).toBe("Couldn’t reach OpenAI.");
  });

  it("saves a pressed shortcut and warns if another app uses it", async () => {
    const user = await open("/settings/shortcuts");
    app.services.Settings.CaptureShortcut.mockReturnValueOnce(
      Object.assign(Promise.resolve({ shortcut: "Ctrl+Shift+D", usedFor: "Visual Studio Code" }), {
        cancel: () => undefined,
      }),
    );
    await user.click(screen.getByRole("button", { name: /^Change .* for push-to-talk$/ }));
    expect(await screen.findByText(/^Saved\. Visual Studio Code also uses/)).toBeTruthy();
    expect(app.data.state.settings.shortcuts.pushToTalk).toEqual(["Ctrl+Shift+D"]);
  });

  it("adds a second shortcut and removes the first", async () => {
    const user = await open("/settings/shortcuts");
    const more = screen.getByRole("button", { name: "More for push-to-talk" });
    await user.click(more);
    expect(screen.queryByRole("menuitem", { name: /^Remove .* for push-to-talk$/ })).toBeNull();
    app.services.Settings.CaptureShortcut.mockReturnValueOnce(
      Object.assign(Promise.resolve({ shortcut: "Mouse4", usedFor: "" }), {
        cancel: () => undefined,
      }),
    );
    await user.click(
      screen.getByRole("menuitem", { name: "Add another shortcut for push-to-talk" }),
    );
    expect(await screen.findByText("mouse button 4")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "More for push-to-talk" }));
    await user.click(screen.getByRole("menuitem", { name: /^Remove Ctrl.*Alt for push-to-talk$/ }));
    await waitFor(() => {
      expect(app.data.state.settings.shortcuts.pushToTalk).toEqual(["Mouse4"]);
    });
  });
});

describe("install count", () => {
  it("has a switch only if this build counts installs", async () => {
    await open("/settings");
    expect(screen.queryByRole("switch", { name: "Install count" })).toBeNull();
    cleanup();
    app.services.About.CountsInstalls.mockResolvedValueOnce(true);
    const user = await open("/settings");
    await user.click(await screen.findByRole("switch", { name: "Install count" }));
    await waitFor(() => {
      expect(app.data.state.settings.telemetry).toBe(false);
    });
  });
});

describe("dictionary", () => {
  it("edits a word with the keyboard", async () => {
    const user = await open("/dictionary");
    await user.click(await screen.findByRole("button", { name: "Edit Supabase" }));
    const row = within(within(screen.getByRole("main")).getByRole("listitem"));
    await user.type(row.getByRole("textbox", { name: "Word" }), " Inc{Enter}");
    await waitFor(() => {
      expect(app.services.Vocabulary.SaveWord).toHaveBeenCalledWith({
        id: 1,
        word: "Supabase Inc",
        soundsLike: "super base",
      });
    });
  });
});

describe("dictionary and snippets", () => {
  it("puts the word first, then what it's also heard as", async () => {
    await open("/dictionary");
    const list = within(await screen.findByRole("region", { name: "Dictionary" }));
    await list.findByText("Supabase");
    const headers = [...(list.getByText("Word").parentElement?.children ?? [])].map(
      (c) => c.textContent,
    );
    expect(headers).toEqual(["Word", "Also heard as"]);
    const line = list.getByRole("listitem");
    expect([...line.querySelectorAll("p")].map((p) => p.textContent)).toEqual([
      "Supabase",
      "super base",
    ]);
    expect(screen.getByText("Applies in every mode, including Local")).toBeTruthy();
  });

  it("shows a dash for nothing, and a snippet's own lines", async () => {
    app.services.Vocabulary.Words.mockResolvedValueOnce([
      { id: 1, word: "Grafana", soundsLike: "" },
    ]);
    await open("/dictionary");
    expect(await screen.findByRole("img", { name: "none" })).toBeTruthy();
    cleanup();
    app.services.Vocabulary.Snippets.mockResolvedValueOnce([
      { id: 1, trigger: "sign off", replacement: "Best,\nSam" },
    ]);
    await open("/snippets");
    const list = within(await screen.findByRole("region", { name: "Snippets" }));
    const line = await list.findByRole("listitem");
    expect(line.querySelectorAll("p")[1]?.textContent).toBe("Best,\nSam");
    expect(
      screen.getByText("Say “sign off” anywhere in a dictation, and Voocl inserts its text"),
    ).toBeTruthy();
  });

  it("opens the form from the title's button and closes it with Esc", async () => {
    const user = await open("/dictionary");
    await screen.findByRole("button", { name: "Edit Supabase" });
    expect(screen.queryByRole("form", { name: "Add word" })).toBeNull();
    await user.click(screen.getByRole("button", { name: "Add word" }));
    const form = screen.getByRole("form", { name: "Add word" });
    // The title's button steps aside while the form's own one adds.
    expect(screen.getAllByRole("button", { name: "Add word" })).toHaveLength(1);
    // The word is what's needed, so typing starts there.
    expect(document.activeElement).toBe(within(form).getByRole("textbox", { name: "Word" }));
    // Off until there's a word, saying why next to it.
    const add = within(form).getByRole("button", { name: "Add word" });
    expect(add.getAttribute("aria-disabled")).toBe("true");
    expect(within(form).getByText("Type a word to add it")).toBeTruthy();
    await user.click(add);
    expect(app.services.Vocabulary.SaveWord).not.toHaveBeenCalled();
    await user.type(within(form).getByRole("textbox", { name: "Word" }), "Grafana");
    expect(add.getAttribute("aria-disabled")).toBeNull();
    expect(within(form).queryByText("Type a word to add it")).toBeNull();
    within(form).getByRole("textbox", { name: "Word" }).focus();
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("form", { name: "Add word" })).toBeNull();
  });

  it("adds a snippet and keeps the form open for the next", async () => {
    const user = await open("/snippets");
    await user.click(await screen.findByRole("button", { name: "Add snippet" }));
    const form = screen.getByRole("form", { name: "Add snippet" });
    await user.type(within(form).getByRole("textbox", { name: "You say" }), "my address");
    // The text can have several lines; the hint says how.
    await user.type(within(form).getByRole("textbox", { name: "Voocl inserts" }), "x");
    expect(within(form).getByText("Enter adds · Shift+Enter for a new line")).toBeTruthy();
    await user.clear(within(form).getByRole("textbox", { name: "Voocl inserts" }));
    await user.type(
      within(form).getByRole("textbox", { name: "Voocl inserts" }),
      "Lange Straße 12",
    );
    await user.click(within(form).getByRole("button", { name: "Add snippet" }));
    await waitFor(() => {
      expect(app.services.Vocabulary.SaveSnippet).toHaveBeenCalledWith({
        id: 0,
        trigger: "my address",
        replacement: "Lange Straße 12",
      });
    });
    const next = await screen.findByRole("form", { name: "Add snippet" });
    expect(within(next).getByRole("textbox", { name: "You say" })).toHaveProperty("value", "");
  });
});

describe("updates", () => {
  it("offers a new version once it is ready", async () => {
    const user = await open("/");
    expect(screen.queryByRole("button", { name: "Restart to update" })).toBeNull();
    app.services.About.UpdateReady.mockResolvedValue("1.1.0");
    act(() => {
      app.emit("update:ready", "1.1.0");
    });
    await user.click(await screen.findByRole("button", { name: "Restart to update" }));
    expect(app.services.About.RestartToUpdate).toHaveBeenCalledOnce();
  });
});

describe("macOS", () => {
  it("asks for Accessibility during the setup and in the settings", async () => {
    app.data.state.settings.onboardingDone = false;
    app.data.state.accessibility = Permission.PermissionUnasked;
    const user = await open("/");
    await user.click(screen.getByRole("button", { name: "Set up Voocl" }));
    await user.click(screen.getByRole("button", { name: "Continue" }));
    await user.click(await screen.findByRole("button", { name: "Continue" }));
    expect(screen.getByText(/only with Accessibility/)).toBeTruthy();
    // The bar keeps its shape: Continue stays, off until it's allowed.
    expect(screen.getByRole("button", { name: "Continue" })).toHaveProperty("disabled", true);

    const answer = Promise.withResolvers<undefined>();
    app.services.Settings.AskAccessibility.mockReturnValueOnce(answer.promise);
    await user.click(screen.getByRole("button", { name: "Open System Settings" }));
    expect(
      await screen.findByRole("button", { name: "Waiting for you to switch it on" }),
    ).toHaveProperty("disabled", true);
    app.data.state.accessibility = Permission.PermissionGranted;
    act(() => {
      app.emit("settings:changed");
    });
    answer.resolve(undefined);
    // Once it's allowed, the practice follows.
    expect(await screen.findByText(/^Waiting for Ctrl/)).toBeTruthy();
    expect(screen.queryByText(/only with Accessibility/)).toBeNull();
  });

  it("asks in the settings until it's allowed", async () => {
    app.data.state.accessibility = Permission.PermissionUnasked;
    const user = await open("/settings");
    // The sidebar's card is the way to the fix.
    await user.click(screen.getByRole("button", { name: /Allow Accessibility.*Fix in Settings/ }));
    await user.click(screen.getByRole("button", { name: "Open System Settings" }));
    expect(app.services.Settings.AskAccessibility).toHaveBeenCalledOnce();
    expect(screen.getAllByRole("button", { name: /push-to-talk/ }).length).toBeGreaterThan(0);
  });
});

describe("desktop that manages shortcuts", () => {
  const ready = {
    status: DesktopStatus.DesktopReady,
    shortcuts: { pushToTalk: "Shift+Alt+D", handsFree: "Ctrl+Alt+Space" },
    configurable: true,
    pasting: Permission.PermissionGranted,
  };
  const change = (desktop: typeof app.data.state.desktop) => {
    app.data.state.desktop = desktop;
    act(() => {
      app.emit("settings:changed");
    });
  };

  it("asks during the setup and then shows its shortcuts", async () => {
    app.data.state.settings.onboardingDone = false;
    const unasked = { ...ready, status: DesktopStatus.DesktopUnasked, shortcuts: null };
    app.data.state.desktop = unasked;
    const user = await open("/");
    await user.click(screen.getByRole("button", { name: "Set up Voocl" }));
    await user.click(screen.getByRole("button", { name: "Continue" }));
    await user.click(await screen.findByRole("button", { name: "Continue" }));
    expect(screen.queryByText(/while you speak/)).toBeNull();
    expect(screen.getByRole("button", { name: "Continue" })).toHaveProperty("disabled", true);

    const answer = Promise.withResolvers<undefined>();
    app.services.Settings.AskDesktop.mockReturnValueOnce(answer.promise);
    await user.click(screen.getByRole("button", { name: "Ask now" }));
    expect(await screen.findByRole("button", { name: "Waiting for your answer" })).toHaveProperty(
      "disabled",
      true,
    );
    change(ready);
    answer.resolve(undefined);
    expect(await screen.findByText(/while you speak/)).toBeTruthy();
    expect(
      within(screen.getByRole("region", { name: "Learn your shortcut" })).getByText("D"),
    ).toBeTruthy();
    expect(screen.queryByText(/Esc/)).toBeNull();
    await waitFor(() => {
      expect(screen.queryByRole("button", { name: /Ask now|Waiting/ })).toBeNull();
    });
  });

  it("shows the shortcuts in the settings but doesn't change them", async () => {
    app.data.state.desktop = ready;
    const user = await open("/settings/shortcuts");
    const pushToTalk = screen.getByRole("heading", { name: "Push-to-talk" }).closest("div");
    expect(pushToTalk?.parentElement?.textContent).toContain("ShiftAltD");
    expect(screen.getAllByText("Not set")).toHaveLength(4);
    expect(screen.queryByRole("button", { name: /push-to-talk/ })).toBeNull();
    await user.click(screen.getByRole("button", { name: "Open its settings" }));
    expect(app.services.Settings.ConfigureShortcuts).toHaveBeenCalledOnce();

    change({ ...ready, pasting: Permission.PermissionDenied });
    await user.click(await screen.findByRole("button", { name: "Ask now" }));
    expect(app.services.Settings.AskDesktop).toHaveBeenCalledOnce();
  });

  it("says what to do if it has no shortcuts for apps", async () => {
    app.data.state.desktop = { ...ready, status: DesktopStatus.DesktopMissing, shortcuts: null };
    await open("/settings/shortcuts");
    expect(screen.getByText(/Wayland session/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Ask now" })).toBeNull();
    expect(screen.getByText(/No dictation shortcut/)).toBeTruthy();
  });

  it("has no styles for apps, which it can't tell apart", async () => {
    app.data.state.desktop = ready;
    await open("/style");
    expect(screen.getByText(/one style applies everywhere/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Add an app/ })).toBeNull();
  });
});

describe("first-run setup", () => {
  it("doesn't ask to speak before the model is there", async () => {
    Object.assign(app.data.state.settings, { onboardingDone: false, mode: Mode.ModeLocal });
    const downloading = { state: State.StateDownloading, done: 100e6, total: 670e6 };
    app.services.Model.Status.mockResolvedValueOnce(downloading).mockResolvedValueOnce(downloading);
    app.services.Settings.CaptureShortcut.mockReturnValueOnce(pressed("Ctrl+Alt"));
    const user = await open("/");
    await user.click(screen.getByRole("button", { name: "Set up Voocl" }));
    await user.click(screen.getByRole("button", { name: "Continue" }));
    const next = await screen.findByRole("button", { name: "Continue" });
    await waitFor(() => {
      expect(next).toHaveProperty("disabled", false);
    });
    await user.click(next);
    await screen.findByRole("heading", { name: "Learn your shortcut" });
    // From here on the model's status is slow to come, wherever it's asked for.
    const status = Promise.withResolvers<typeof downloading>();
    app.services.Model.Status.mockReturnValue(status.promise);
    await goOn(user);
    expect(screen.getByRole("textbox", { name: "Dictate here" })).toBeTruthy();
    expect(screen.queryByText(/out loud/)).toBeNull();
    status.resolve(downloading);
    // Dictating would fail at once, so the box waits: how far the model got, on a line, with
    // the keys under it, and the bar says skipping is fine. Skip stays.
    expect(await screen.findByText("Speech model downloading…")).toBeTruthy();
    expect(screen.getByText("14%")).toBeTruthy();
    expect(
      screen.getByRole("progressbar", { name: "Speech model" }).getAttribute("aria-valuenow"),
    ).toBe("14");
    expect(screen.getByText("It keeps downloading")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Skip for now" })).toHaveProperty("disabled", false);
    // Once it's there, the box asks to speak by itself.
    act(() => {
      app.emit("model:download", { state: State.StateReady, done: 670e6, total: 670e6 });
    });
    expect(screen.queryByText(/Speech model downloading/)).toBeNull();
    expect(screen.getByText("Dictate to continue")).toBeTruthy();
    expect(screen.getByText(/and read the sentence above/)).toBeTruthy();
    app.services.Model.Status.mockImplementation(() =>
      Promise.resolve({ state: State.StateMissing, done: 0, total: 670e6 }),
    );
  });

  it("leads through all steps", async () => {
    Object.assign(app.data.state, { hasOpenaiKey: false });
    app.data.state.settings.onboardingDone = false;
    const press = pressLater();
    const user = await open("/");
    await user.click(screen.getByRole("button", { name: "Set up Voocl" }));
    await user.click(screen.getByRole("button", { name: "Continue" }));
    const next = await screen.findByRole("button", { name: "Continue" });
    expect(next).toHaveProperty("disabled", true); // no key yet

    // Continue checks and saves a typed key; there's no separate Save button.
    expect(screen.queryByRole("button", { name: "Save key" })).toBeNull();
    app.services.Settings.SaveKey.mockImplementationOnce(() => {
      app.data.state.hasOpenaiKey = true;
      return Promise.resolve();
    });
    await user.type(screen.getByLabelText("OpenAI API key", { selector: "input" }), "sk-test");
    expect(next).toHaveProperty("disabled", false);
    await user.click(next);
    expect(app.services.Settings.SaveKey).toHaveBeenCalledWith("openai", "sk-test");
    // It says the key is saved, then goes on by itself.
    expect(await screen.findByText("Key saved")).toBeTruthy();
    expect(await screen.findByRole("heading", { name: "Learn your shortcut" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Continue" })).toHaveProperty("disabled", true);
    press();
    await goOn(user);
    await user.click(
      within(screen.getByRole("contentinfo")).getByRole("button", { name: "Skip for now" }),
    );
    await waitFor(() => {
      expect(app.runtime.Window.Close).toHaveBeenCalled();
    });
    expect(app.data.state.settings.onboardingDone).toBe(true);
  });

  it("keeps the same bar at the bottom of every step", async () => {
    app.data.state.settings.onboardingDone = false;
    const press = pressLater();
    const user = await open("/");
    await user.click(screen.getByRole("button", { name: "Set up Voocl" }));
    const bar = () => within(screen.getByRole("contentinfo"));
    expect(bar().getByRole("button", { name: "Continue" })).toHaveProperty("disabled", false);
    await user.click(bar().getByRole("button", { name: "Continue" }));
    await screen.findByRole("heading", { name: "Choose how Voocl writes" });
    expect(bar().getByRole("button", { name: "Back" })).toBeTruthy();
    await user.click(bar().getByRole("button", { name: "Continue" }));
    await screen.findByRole("heading", { name: "Learn your shortcut" });
    // Waiting for the keys: Continue is off and says why; pressing them is the way on.
    const next = bar().getByRole("button", { name: "Continue" });
    expect(next).toHaveProperty("disabled", true);
    expect(next.getAttribute("aria-describedby")).toBeTruthy();
    expect(document.getElementById(next.getAttribute("aria-describedby") ?? "")?.textContent).toBe(
      "Press the shortcut to continue",
    );
    expect(bar().queryByRole("button", { name: "Skip" })).toBeNull();
    press();
    await goOn(user);
    expect(bar().getByRole("button", { name: "Start using Voocl" })).toHaveProperty(
      "disabled",
      true,
    );
    // The way past the last step is a quiet button left of Back, and the bar's left says how
    // to finish it, so Back and the main button stay where they are in every step.
    const buttons = bar()
      .getAllByRole("button")
      .map((b) => b.textContent);
    expect(buttons).toEqual(["Skip for now", "Back", "Start using Voocl"]);
    const start = bar().getByRole("button", { name: "Start using Voocl" });
    expect(document.getElementById(start.getAttribute("aria-describedby") ?? "")?.textContent).toBe(
      "Dictate to continue",
    );
  });

  it("goes on with Enter once it hears the user", async () => {
    app.data.state.settings.onboardingDone = false;
    app.services.Settings.MicrophoneLevel.mockResolvedValue(0.6);
    const user = await open("/");
    await user.click(screen.getByRole("button", { name: "Set up Voocl" }));
    expect(await screen.findByText("We hear you", {}, { timeout: 3000 })).toBeTruthy();
    // The bar says so.
    expect(
      within(screen.getByRole("contentinfo")).getByText("Press Enter to continue"),
    ).toBeTruthy();
    (document.activeElement as HTMLElement | null)?.blur();
    await user.keyboard("{Enter}");
    expect(await screen.findByRole("heading", { name: "Choose how Voocl writes" })).toBeTruthy();
    app.services.Settings.MicrophoneLevel.mockImplementation(() => Promise.resolve(0));
  });

  it("goes on with Enter from the mode once it has what it needs", async () => {
    app.data.state.settings.onboardingDone = false;
    const user = await open("/");
    await user.click(screen.getByRole("button", { name: "Set up Voocl" }));
    await goOn(user);
    await screen.findByRole("heading", { name: "Choose how Voocl writes" });
    expect(
      within(screen.getByRole("contentinfo")).getByText("Press Enter to continue"),
    ).toBeTruthy();
    (document.activeElement as HTMLElement | null)?.blur();
    await user.keyboard("{Enter}");
    expect(await screen.findByRole("heading", { name: "Learn your shortcut" })).toBeTruthy();
  });

  it("goes back a step", async () => {
    app.data.state.settings.onboardingDone = false;
    const user = await open("/");
    await user.click(screen.getByRole("button", { name: "Set up Voocl" }));
    expect(screen.queryByRole("button", { name: "Back" })).toBeNull();
    await user.click(screen.getByRole("button", { name: "Continue" }));
    expect(await screen.findByRole("heading", { name: "Choose how Voocl writes" })).toBeTruthy();
    expect(screen.getByRole("progressbar").getAttribute("aria-valuenow")).toBe("2");
    await user.click(screen.getByRole("button", { name: "Back" }));
    expect(screen.getByRole("heading", { name: "Say something" })).toBeTruthy();
  });

  it("starts the model download as soon as a mode needs it", async () => {
    app.data.state.settings.onboardingDone = false;
    const user = await open("/");
    await user.click(screen.getByRole("button", { name: "Set up Voocl" }));
    await user.click(screen.getByRole("button", { name: "Continue" }));
    await screen.findByRole("heading", { name: "Choose how Voocl writes" });
    expect(app.services.Model.Download).not.toHaveBeenCalled();
    await user.click(screen.getByRole("radio", { name: /^Local/ }));
    await waitFor(() => {
      expect(app.services.Model.Download).toHaveBeenCalledOnce();
    });
    expect(screen.getByRole("button", { name: "Continue" })).toHaveProperty("disabled", false);
  });

  it("lights each key of the shortcut as it's held", async () => {
    app.data.state.settings.onboardingDone = false;
    pressLater();
    const user = await open("/");
    await user.click(screen.getByRole("button", { name: "Set up Voocl" }));
    await user.click(screen.getByRole("button", { name: "Continue" }));
    await user.click(await screen.findByRole("button", { name: "Continue" }));
    await screen.findByRole("heading", { name: "Learn your shortcut" });
    const held = () => [...document.querySelectorAll("kbd[data-held]")].map((k) => k.textContent);
    expect(held()).toEqual([]);
    act(() => {
      app.emit("shortcut:held", "Ctrl");
    });
    expect(held()).toEqual(["Ctrl"]);
    // The line under the keys says what's left to do.
    expect(screen.getByText(/Now add Alt\./)).toBeTruthy();
    act(() => {
      app.emit("shortcut:held", "Ctrl+Alt");
    });
    expect(held()).toEqual(["Ctrl", "Alt"]);
    expect(screen.getByText(/Keep holding…/)).toBeTruthy();
    // Held a moment, it says to let go.
    expect(await screen.findByText(/Now let go\./, {}, { timeout: 2000 })).toBeTruthy();
    // The heading stays where it is: only its words change.
    expect(screen.getByText("Press and hold")).toBeTruthy();
  });

  it("saves a pasted key at once and waits for Continue", async () => {
    Object.assign(app.data.state, { hasOpenaiKey: false });
    app.data.state.settings.onboardingDone = false;
    const user = await open("/");
    await user.click(screen.getByRole("button", { name: "Set up Voocl" }));
    await user.click(screen.getByRole("button", { name: "Continue" }));
    app.services.Settings.SaveKey.mockImplementationOnce(() => {
      app.data.state.hasOpenaiKey = true;
      return Promise.resolve();
    });
    const field = await screen.findByLabelText("OpenAI API key", { selector: "input" });
    // Where the key is kept, and then how its check goes, is said right of the field's name.
    const status = () => document.getElementById(field.getAttribute("aria-describedby") ?? "");
    expect(status()?.textContent).toBe("Kept in your password store");
    await user.click(field);
    await user.paste("sk-test");
    expect(app.services.Settings.SaveKey).toHaveBeenCalledWith("openai", "sk-test");
    expect(await screen.findByText("Key saved")).toBeTruthy();
    expect(status()?.textContent).toBe("Key saved");
    // It stays on the step, with Continue on and ready for Enter.
    const next = within(screen.getByRole("contentinfo")).getByRole("button", { name: "Continue" });
    await waitFor(() => {
      expect(document.activeElement).toBe(next);
    });
    expect(screen.getByRole("heading", { name: "Choose how Voocl writes" })).toBeTruthy();
  });

  it("has the user press the shortcut before going on", async () => {
    app.data.state.settings.onboardingDone = false;
    app.services.Settings.CaptureShortcut.mockReturnValueOnce(pressed("Ctrl+Shift"));
    const user = await open("/");
    await user.click(screen.getByRole("button", { name: "Set up Voocl" }));
    await user.click(screen.getByRole("button", { name: "Continue" }));
    await user.click(await screen.findByRole("button", { name: "Continue" }));
    // Other keys: use them, or keep the planned ones. Either is done.
    // In plain words: what was pressed, then the question under it; the keys pressed are the
    // large ones, and both choices are as tall as the bar's buttons.
    expect(await screen.findByText("You pressed Ctrl + Shift")).toBeTruthy();
    expect(screen.getByText("Use these keys instead?")).toBeTruthy();
    expect(screen.queryByText(/^Not Ctrl/)).toBeNull();
    expect(screen.getByRole("button", { name: /^Use Ctrl\s\+\sShift$/ }).className).toContain(
      "h-10",
    );
    // The choice is made in the practice; Continue stays in the bar, off, and says why.
    const next = screen.getByRole("button", { name: "Continue" });
    expect(next).toHaveProperty("disabled", true);
    expect(document.getElementById(next.getAttribute("aria-describedby") ?? "")?.textContent).toBe(
      "Choose which keys to use",
    );
    // The way to other keys keeps its place, unseen while the card asks.
    expect(screen.queryByRole("button", { name: "Use a different shortcut" })).toBeNull();
    expect(
      screen
        .getByRole("button", { name: "Use a different shortcut", hidden: true })
        .closest(".invisible"),
    ).toBeTruthy();

    await user.click(screen.getByRole("button", { name: /^Keep Ctrl\s\+\sAlt$/ }));
    expect(await screen.findByText(/That’s it/)).toBeTruthy();
    expect(screen.getByText("Hold these keys whenever you want to dictate")).toBeTruthy();
    expect(app.services.Settings.Update).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Continue" })).toHaveProperty("disabled", false);
    // The tip for longer texts takes the line under the keys, so the card keeps its height, and
    // Enter goes on.
    expect(screen.getByText(/For longer texts/)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Use a different shortcut" })).toBeTruthy();
    expect(
      within(screen.getByRole("contentinfo")).getByText("Press Enter to continue"),
    ).toBeTruthy();
    (document.activeElement as HTMLElement | null)?.blur();
    await user.keyboard("{Enter}");
    expect(await screen.findByRole("heading", { name: "Your first dictation" })).toBeTruthy();
  });

  it("takes the pressed keys as the new shortcut", async () => {
    app.data.state.settings.onboardingDone = false;
    app.services.Settings.CaptureShortcut.mockReturnValueOnce(
      Object.assign(Promise.resolve({ shortcut: "Ctrl+Shift", usedFor: "" }), {
        cancel: () => undefined,
      }),
    );
    const user = await open("/");
    await user.click(screen.getByRole("button", { name: "Set up Voocl" }));
    await user.click(screen.getByRole("button", { name: "Continue" }));
    await user.click(await screen.findByRole("button", { name: "Continue" }));
    await user.click(await screen.findByRole("button", { name: /^Use Ctrl\s\+\sShift$/ }));
    await waitFor(() => {
      expect(app.data.state.settings.shortcuts.pushToTalk).toEqual(["Ctrl+Shift"]);
    });
    expect(await screen.findByText(/That’s it/)).toBeTruthy();
  });
});

describe("first dictation", () => {
  it("celebrates it and offers to start", async () => {
    app.data.state.settings.onboardingDone = false;
    app.services.Settings.CaptureShortcut.mockReturnValueOnce(pressed("Ctrl+Alt"));
    const user = await open("/");
    await user.click(screen.getByRole("button", { name: "Set up Voocl" }));
    await user.click(screen.getByRole("button", { name: "Continue" }));
    await user.click(await screen.findByRole("button", { name: "Continue" }));
    await screen.findByRole("heading", { name: "Learn your shortcut" });
    await goOn(user);
    expect(screen.getByRole("button", { name: "Skip for now" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Start using Voocl" })).toHaveProperty(
      "disabled",
      true,
    );
    // The steps before this one are checked off.
    const parts = () =>
      [...screen.getByRole("progressbar").children].map((p) => p.getAttribute("data-state"));
    expect(parts()).toEqual(["done", "done", "done", "now"]);

    // The box says what to do, in focus, and to click it first, out of focus.
    expect(screen.getByText(/and read the sentence above/)).toBeTruthy();
    await user.click(screen.getByRole("contentinfo"));
    expect(await screen.findByText("Click here first")).toBeTruthy();

    // Only the sentence to read, and what to watch for in it.
    const before = screen.getByRole("blockquote").textContent;
    expect(before).toBe("“Um, can we move the call to Tuesday, no wait, Thursday?”");
    expect(screen.getByText("Watch the “um” and the correction disappear.")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Try another" }));
    expect(screen.getByRole("blockquote").textContent).not.toBe(before);

    app.data.history = [{ ...dictation(1, "Move the call to Thursday"), latencyMs: 820 }];
    act(() => {
      app.emit("history:changed");
    });
    expect(await screen.findByText("That’s it, 0.8 s from speech to text")).toBeTruthy();
    // What was said, with the word cleanup took out struck through, once.
    expect(screen.getByText("You said")).toBeTruthy();
    expect(screen.getByText("um").tagName).toBe("S");
    // The paste didn't reach the box here, so it shows the text from the history,
    // which becomes the result, under its own label.
    expect(await screen.findByRole("textbox", { name: "Voocl wrote" })).toHaveProperty(
      "value",
      "Move the call to Thursday",
    );
    // The clean text is the box's: the card doesn't show it a second time.
    expect(screen.queryByRole("blockquote")).toBeNull();
    // How to go on, once the setup is done.
    expect(screen.getByText(/Voocl lives in your tray/)).toBeTruthy();
    // Next to the taskbar's corner, with the tray's own icons: the dark one for a light taskbar
    // and the light one for a dark taskbar, each at 16 px.
    const icons = [...document.querySelectorAll("img")].map((img) => img.getAttribute("src"));
    expect(icons.some((src) => src?.includes("tray-dark"))).toBe(true);
    expect(icons.some((src) => src?.includes("tray-light"))).toBe(true);
    // There's no skipping a step that's done: Skip keeps its place, unseen, and the bar's left
    // says Enter starts; the card's header says it worked, so the bar doesn't repeat it.
    expect(screen.queryByRole("button", { name: "Skip for now" })).toBeNull();
    const bar = within(screen.getByRole("contentinfo"));
    expect(bar.getByText("Press Enter to start")).toBeTruthy();
    expect(bar.queryByText("Done")).toBeNull();
    // The way on takes focus, so Enter finishes.
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Start using Voocl" }));
    // The same name for another sentence in every state.
    expect(screen.getByRole("button", { name: "Try another" })).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Start using Voocl" }));
    await waitFor(() => {
      expect(app.data.state.settings.onboardingDone).toBe(true);
    });
  });
});
