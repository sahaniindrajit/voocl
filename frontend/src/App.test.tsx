import { act, cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { Tone } from "@bindings/internal/appicon";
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
afterEach(() => {
  cleanup();
  toast.dismiss(); // messages outlive the window they were in
});

describe("history", () => {
  it("shows an app's own icon once it's there, and its logo until then", async () => {
    app.data.history = [
      { ...dictation(2, "Move the launch"), app: "Zen" },
      dictation(1, "Book the dentist"),
    ];
    await open("/");
    const rows = await screen.findAllByRole("article");
    const icon = (i: number) => rows[i]?.querySelector("img")?.getAttribute("src");
    expect(icon(0)).toBeUndefined();
    expect(icon(1)).toMatch(/^data:image\/svg/);
    app.data.icons = [
      { name: "Zen", picture: { src: "data:image/png;base64,zen", tone: Tone.Dark } },
    ];
    act(() => {
      app.emit("history:changed");
    });
    await waitFor(() => {
      expect(icon(0)).toBe("data:image/png;base64,zen");
    });
    expect(icon(1)).toMatch(/^data:image\/svg/);
  });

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
    await user.click(screen.getByRole("button", { name: /^Copy the dictation/ }));
    // What was searched for is marked.
    expect(screen.getByText("dentist").tagName).toBe("MARK");
    expect(app.services.History.Copy).toHaveBeenCalledWith(1);
    // A check and "Copied" say it worked, instead of a message.
    expect(await screen.findByText("Copied", { selector: "[role=status]" })).toBeTruthy();

    await user.click(screen.getByRole("button", { name: /^More for the dictation/ }));
    await user.click(await screen.findByRole("menuitem", { name: "Details" }));
    // What was said before cleanup, with the word it took out struck through.
    expect(screen.getByText("um").tagName).toBe("S");
    expect(screen.getByText("Slack")).toBeTruthy();

    await user.click(screen.getByRole("button", { name: /^More for the dictation/ }));
    await user.click(await screen.findByRole("menuitem", { name: "Paste again" }));
    expect(app.services.History.Paste).toHaveBeenCalledWith(1);
    await user.click(screen.getByRole("button", { name: /^More for the dictation/ }));
    await user.click(await screen.findByRole("menuitem", { name: "Delete" }));
    expect(app.services.History.Delete).toHaveBeenCalledWith(1);
    await user.click(await screen.findByRole("button", { name: "Undo" }));
    expect(app.services.History.Restore).toHaveBeenCalledWith(1);
  });

  it("deletes and brings back with the keyboard alone, which keeps its place", async () => {
    app.data.history = [dictation(2, "Move the launch"), dictation(1, "Book the dentist")];
    const user = await open("/");
    const menus = await screen.findAllByRole("button", { name: /^More for the dictation/ });
    const [first] = menus;
    // A row that comes back is a new element, so by the dictation and not by the button.
    const menuOf = () => {
      expect(document.activeElement?.getAttribute("aria-label")).toMatch(/^More for the dictation/);
      return document.activeElement?.closest("[data-entry]")?.getAttribute("data-entry");
    };
    act(() => {
      first?.focus();
    });
    await user.keyboard("{Enter}");
    (await screen.findByRole("menuitem", { name: "Delete" })).focus();
    await user.keyboard("{Enter}");
    await screen.findByText("Dictation deleted");
    // The next dictation's menu, not the one that's going away.
    await waitFor(() => {
      expect(menuOf()).toBe("1");
    });

    await user.keyboard("{Control>}z{/Control}");
    expect(app.services.History.Restore).toHaveBeenCalledWith(2);
    await waitFor(() => {
      expect(menuOf()).toBe("2");
    });
    // There's nothing left to undo, and in a text field Ctrl+Z is the field's.
    await user.keyboard("{Control>}z{/Control}");
    expect(app.services.History.Restore).toHaveBeenCalledOnce();
  });

  it("stays on the search when one without results is emptied", async () => {
    app.data.history = [dictation(1, "Book the dentist")];
    const user = await open("/");
    const search = await screen.findByRole("searchbox");
    await user.type(search, "zzz");
    expect(
      await screen.findByText(/No dictation or app with/, { selector: "[role=status]" }),
    ).toBeTruthy();
    // The full list takes its time: until it's there, nothing says there's none.
    let show: (found: typeof app.data.history) => void = () => undefined;
    app.services.History.List.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          show = resolve;
        }),
    );
    await user.keyboard("{Escape}");
    expect(document.activeElement).toBe(search);
    expect(screen.queryByText(/in any app and start talking/)).toBeNull();
    act(() => {
      show(app.data.history);
    });
    expect(await screen.findByRole("article")).toBeTruthy();
    expect(document.activeElement).toBe(search);
  });

  it("shows what was cut in the newest dictation, which leads the page", async () => {
    app.data.history = [dictation(2, "Move the launch"), dictation(1, "Call Priya")];
    await open("/");
    const entries = await screen.findAllByRole("article");
    expect(entries.map((e) => e.querySelectorAll("s").length > 0)).toEqual([true, false]);
    // Its copy button has a name to read, the others' only an icon.
    expect(entries[0]?.querySelector("button[aria-label^=Copy]")?.textContent).toBe("Copy");
    expect(entries[1]?.querySelector("button[aria-label^=Copy]")?.textContent).toBe("");
  });

  it("says today's words and the time they saved, or when the last dictation was", async () => {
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
    // The time saved is the title, the words the card's large number.
    expect(await screen.findByRole("heading", { name: "1 h 30 min saved today" })).toBeTruthy();
    const today = await screen.findByRole("region", { name: "Today’s numbers" });
    expect(today.textContent).toContain("412words today");
    expect(today.textContent).toContain("14 dictations");
    expect(screen.getByRole("region", { name: "Last 7 days" }).textContent).toContain("3,104");

    // A day without any says when the last one was, and how to start.
    cleanup();
    app.services.Usage.Summary.mockResolvedValue({
      today: nothing,
      week: totals(96, 3104),
      month: totals(96, 3104),
      allTime: totals(96, 3104),
      days: [],
      todayByHour: [],
      ...noHistory,
      pricesUpdated: "2026-12-20",
    });
    await open("/");
    expect(await screen.findByText("Last dictation 12 min ago")).toBeTruthy();
    const quiet = await screen.findByRole("region", { name: "Today’s numbers" });
    expect(within(quiet).getByRole("heading", { name: "Nothing yet today" })).toBeTruthy();
    expect(quiet.textContent).toContain("in any app and talk");
  });

  it("keeps the next steps for the first few dictations", async () => {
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
    // Half a minute saved isn't worth saying yet.
    const today = await screen.findByRole("region", { name: "Today’s numbers" });
    expect(today.textContent).toContain("20words today");
    expect(screen.queryByRole("heading", { name: /saved today$/ })).toBeNull();
    // The ways to the dictionary, snippets and styles are under the history for now.
    const next = within(screen.getByRole("navigation", { name: "Next steps" }));
    expect(next.getAllByRole("link")).toHaveLength(3);

    cleanup();
    app.services.Usage.Summary.mockResolvedValue(summary(12, 400, 900));
    await open("/");
    expect(await screen.findByRole("article")).toBeTruthy();
    await screen.findByRole("heading", { name: "15 minutes saved today" });
    expect(screen.queryByRole("navigation", { name: "Next steps" })).toBeNull();

    // Once they know Voocl, a cleared history isn't a first run.
    cleanup();
    app.data.history = [];
    await open("/");
    expect(await screen.findByText("Your history is empty")).toBeTruthy();
    expect(screen.queryByRole("textbox", { name: "Try it here" })).toBeNull();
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
    // One headline: the keys to hold.
    expect((await screen.findByRole("heading", { level: 1, name: /^Hold/ })).textContent).toMatch(
      /^Hold Ctrl\s*Alt in any app and start talking$/,
    );
    expect(screen.queryByRole("heading", { name: /^Then hold/ })).toBeNull();
    expect(screen.getByRole("heading", { name: "Try saying" })).toBeTruthy();
    // Two sentences, each as you'd say it, with what Voocl leaves out struck.
    const tries = within(screen.getByRole("region", { name: "Start dictating" })).getAllByRole(
      "listitem",
    );
    expect(tries).toHaveLength(2);
    expect(tries[0]?.textContent.replaceAll(" (removed)", "")).toBe(
      "“Um, can we move the call to Tuesday, no wait, Thursday?”",
    );
    expect(
      [...(tries[0]?.querySelectorAll("s") ?? [])].map((el) => el.firstChild?.textContent),
    ).toEqual(["Um,", "Tuesday, no wait,"]);
    // The box says to click it first, then shows the keys to hold.
    const box = screen.getByRole("textbox", { name: "Try it here" });
    expect(box.getAttribute("aria-describedby")).toBeTruthy();
    expect(screen.getByText("Click here to try it")).toBeTruthy();
    box.focus();
    expect((await screen.findByText(/and speak$/)).textContent).toMatch(
      /^Hold Ctrl\s*Alt and speak$/,
    );
    // The ways to the other pages come after the first dictation.
    expect(screen.queryByRole("navigation", { name: "Next steps" })).toBeNull();
  });

  it("asks for the key across the page until it's there", async () => {
    app.data.state.hasOpenaiKey = false;
    await open("/");
    const banner = await screen.findByText("Add your OpenAI key to start dictating.");
    expect(banner.closest("[role=status]")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Add key" })).toBeTruthy();
    cleanup();
    app.data.state.hasOpenaiKey = true;
    await open("/");
    expect(screen.queryByText(/to start dictating/)).toBeNull();
  });

  it("waits for the key in the first-run card", async () => {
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
    const heading = card.getByRole("heading", { name: /^Then hold/ });
    expect(heading.textContent).toMatch(/^Then hold Ctrl\s*Alt in any app$/);
    expect(heading.className).toContain("text-pencil");
    const box = card.getByRole("textbox", { name: "Try it here" });
    expect(box).toHaveProperty("disabled", true);
    // The banner asks for the key, so the box and the line under the title don't repeat it.
    expect(card.getByText("Try it here once you have a key").id).toBe(
      box.getAttribute("aria-describedby"),
    );
    expect(screen.queryByText(/key to try it here/)).toBeNull();
    // Nothing dictated and no key: the page says one step is left.
    expect(screen.getByRole("heading", { level: 1, name: "One step left" })).toBeTruthy();
    expect(
      screen.getByText("Add your key, then try your first dictation, here or in any app"),
    ).toBeTruthy();
    expect(screen.getAllByText(/key to start dictating/)).toHaveLength(1);
    // The banner and the sidebar's card both lead to the key.
    expect(screen.getByRole("button", { name: "Add key" })).toBeTruthy();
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
      // On the line under the text: what was cut, then Show more.
      const more = await screen.findByRole("button", { name: /^Show more/ });
      expect(more.parentElement?.textContent).toMatch(
        /1 word cut[\s\S]*Show more of the dictation at .*$/,
      );
      await user.click(more);
      expect(screen.getByRole("button", { name: /^Show less/ })).toBeTruthy();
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
    // A week has its numbers over the bars, so pointing at one has nothing to add.
    expect(within(week).getByText("412")).toBeTruthy();
    await user.hover(within(week).getByRole("button", { name: /^Tuesday, December 29/ }));
    expect(screen.queryByText("Tuesday, December 29")).toBeNull();
    // 11 min saved in the last 7 days against 1 min in the 7 before.
    expect(screen.getByText(/10 min more than the 7 days before/)).toBeTruthy();

    await user.click(screen.getByRole("tab", { name: "30 days" }));
    const month = await screen.findByRole("group", { name: /^Words per day, last 30 days/ });
    expect(within(month).getAllByRole("button")).toHaveLength(30);
    // Pointing at a bar shows its words on one line in a band of its own over the plot; what
    // a bar counts stays.
    await user.hover(within(month).getByRole("button", { name: /^Tuesday, December 29/ }));
    expect(screen.getByText("Tuesday, December 29").parentElement?.textContent).toBe(
      "10 wordsTuesday, December 29",
    );
    expect(screen.getByText("Words per day").className).not.toContain("opacity-0");
    await user.unhover(within(month).getByRole("button", { name: /^Tuesday, December 29/ }));
    // Nothing to compare 30 days with, so it doesn't.
    expect(screen.queryByText(/than the 7 days before/)).toBeNull();

    // Today is by the hour, and the caption says so.
    await user.click(screen.getByRole("tab", { name: "Today" }));
    const today = await screen.findByRole("group", { name: "Words by hour, today: 40 words" });
    // Today's line under the time saved says it's so far, and what yesterday saved in all.
    expect(screen.getByText("So far today · Yesterday: <1 min")).toBeTruthy();
    // The period is on the tabs; its heading is there for screen readers.
    expect(screen.getByRole("heading", { name: "Today" }).className).toBe("sr-only");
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

  /** The date a number of days before another, YYYY-MM-DD. */
  const dateBack = (date: string, days: number) =>
    new Date(Date.parse(`${date}T00:00:00Z`) - days * 864e5).toISOString().slice(0, 10);

  it("shows the last seven days in the first weeks, on Home and Usage", async () => {
    vi.useFakeTimers({ toFake: ["Date"], now: new Date(2026, 11, 24, 14) });
    const words = { ...nothing, dictations: 13, words: 670, savedSeconds: 720 };
    app.services.Usage.Summary.mockResolvedValue({
      today: nothing,
      week: words,
      month: words,
      allTime: words,
      days: Array.from({ length: 7 }, (_, i) => ({
        date: dateBack("2026-12-24", 6 - i),
        words: i === 5 ? 670 : 0,
        dictations: i === 5 ? 13 : 0,
        audioSeconds: 0,
      })),
      todayByHour: [],
      year: Array.from({ length: 365 }, (_, i) => ({
        date: dateBack("2026-12-24", 364 - i),
        words: i === 363 ? 670 : 0,
        dictations: i === 363 ? 13 : 0,
        audioSeconds: 0,
      })),
      streak: { current: 1, longest: 1, activeDays: 1 },
      apps: [{ name: "Slack", dictations: 13, words: 670 }],
      pricesUpdated: "2026-12-20",
    });
    for (const [path, name] of [
      ["/", "Activity"],
      ["/usage", "Day by day"],
    ] as const) {
      await open(path);
      const card = within(await screen.findByRole("region", { name }));
      expect(card.getByRole("heading", { name: "Day 1 of a streak" })).toBeTruthy();
      expect(card.getAllByRole("listitem")).toHaveLength(7);
      expect(card.getByText("Wednesday, December 23: 670 words")).toBeTruthy();
      expect(card.queryByRole("application")).toBeNull();
      if (path === "/") cleanup();
    }
    // Nothing to compare with yet, and an average of one day would say nothing.
    expect(screen.getByText("Since Dec 23")).toBeTruthy();
    expect(screen.queryByText(/ a day$/)).toBeNull();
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
      allTime: { ...nothing, dictations: 4, words: 1020 },
      days: [],
      todayByHour: [],
      // Past the first four weeks, so there's a calendar.
      year: [
        ...Array.from({ length: 30 }, (_, i) => day(dateBack("2026-12-27", 29 - i), 10)),
        day("2026-12-28", 900),
        day("2026-12-29", 0),
        day("2026-12-30", 120),
      ],
      streak: { current: 1, longest: 12, activeDays: 40 },
      apps: [
        { name: "Google Chrome", dictations: 3, words: 750 },
        { name: "Slack", dictations: 1, words: 250 },
      ],
      pricesUpdated: "2026-12-20",
    });
    const user = await open("/usage");
    const activity = within(await screen.findByRole("region", { name: "Day by day" }));
    act(() => {
      activity.getByRole("application").focus();
    });
    await user.keyboard("{ArrowDown}");
    expect(activity.getByRole("status").textContent).toBe("Wednesday, December 30: 120 words");
    await user.keyboard("{ArrowUp}{ArrowUp}");
    expect(activity.getByRole("status").textContent).toBe("Monday, December 28: 900 words");
    const record = (name: string) => activity.getByText(name).nextSibling?.textContent;
    expect(record("Current streak")).toBe("1 day");
    expect(record("Longest streak")).toBe("12 days");
    expect(record("Best day")).toBe("900 words on Dec 28");
    expect(activity.getAllByText("900 words").length).toBeGreaterThan(0);
    const apps = within(screen.getByRole("region", { name: "Where you dictate" }));
    expect(apps.getAllByRole("listitem").map((li) => li.textContent)).toEqual([
      "Chrome75%, 750 words",
      "Slack25%, 250 words",
    ]);
  });
});

describe("usage before the first dictation", () => {
  it("says what will be here and how to start, without a period to choose", async () => {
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
    await open("/usage");
    expect(await screen.findByText("Your first dictation starts here")).toBeTruthy();
    expect(screen.queryByRole("tab")).toBeNull();
  });
});

describe("style", () => {
  it("chooses a style for one app and goes back", async () => {
    const user = await open("/style");
    // Adding is on the group's line in every state; with no app yet, a row says so.
    const apps = within(await screen.findByRole("region", { name: "Apps" }));
    expect(apps.getByText("No apps yet")).toBeTruthy();
    await user.click(apps.getByRole("combobox", { name: "Add an app style" }));
    await user.click(await screen.findByRole("option", { name: "Slack" }));
    expect(screen.queryByText("No apps yet")).toBeNull();
    expect(apps.getByRole("combobox", { name: "Add an app style" })).toBeTruthy();
    await user.click(await screen.findByRole("combobox", { name: "Style in Slack" }));
    await user.click(await screen.findByRole("option", { name: "Raw" }));
    await waitFor(() => {
      expect(app.data.state.settings.appStyles).toEqual([
        { app: "slack.exe", name: "Slack", style: Style.StyleRaw },
      ]);
    });
    await user.click(screen.getByRole("button", { name: "Remove Slack" }));
    await waitFor(() => {
      expect(app.data.state.settings.appStyles).toEqual([]);
    });
    // The keyboard goes on from adding, and Undo brings the app back.
    await waitFor(() => {
      expect(document.activeElement).toBe(
        screen.getByRole("combobox", { name: "Add an app style" }),
      );
    });
    await user.click(await screen.findByRole("button", { name: "Undo" }));
    await waitFor(() => {
      expect(app.data.state.settings.appStyles).toHaveLength(1);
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
    const reason = screen.getByText("not in Local");
    expect(screen.getByRole("radio", { name: "Formal" }).getAttribute("aria-describedby")).toBe(
      reason.id,
    );
    // Clean shows only what Local's rules take out: a filler word and a correction.
    const struck = [...document.querySelectorAll("s")].map((el) => el.firstChild?.textContent);
    expect(struck).toEqual(["Um,", "six, no,"]);
    expect(screen.getByText("Ums and corrections removed")).toBeTruthy();
    const links = screen.getAllByRole("link", { name: "Change mode" });
    expect(links).toHaveLength(1);
    expect(links[0]?.getAttribute("href")).toContain("/settings/transcription");
  });
});

/** The name of the switch for the start and stop tones. */
const soundSwitch = "Play a sound when recording starts and stops";

describe("settings", () => {
  it("brings the shortcuts back after a preset replaced them", async () => {
    const user = await open("/settings/shortcuts");
    const before = structuredClone(app.data.state.settings.shortcuts);
    await user.click(await screen.findByRole("button", { name: "Shortcut presets" }));
    await user.click(await screen.findByRole("menuitem", { name: /Control and Windows keys/ }));
    expect(await screen.findByText("All shortcuts changed")).toBeTruthy();
    app.services.Settings.Update.mockClear();
    await user.click(screen.getByRole("button", { name: "Undo" }));
    await waitFor(() => {
      expect(app.services.Settings.Update).toHaveBeenCalledWith(
        expect.objectContaining({ shortcuts: before }),
      );
    });
  });

  it("says what a switch does along with its name", async () => {
    await open("/settings");
    const enter = screen.getByRole("switch", { name: "Say “press enter” to send" });
    const hint = document.getElementById(enter.getAttribute("aria-describedby") ?? "");
    expect(hint?.textContent).toBe("End a dictation with “press enter” and Voocl presses the key");
    // One whose name says it all has nothing under it.
    const sounds = screen.getByRole("switch", { name: soundSwitch });
    expect(sounds.getAttribute("aria-describedby")).toBeNull();
  });

  it("keeps the keyboard's place while a key is replaced", async () => {
    app.data.state.hasOpenaiKey = true;
    const user = await open("/settings/transcription");
    await user.click(await screen.findByRole("button", { name: "Replace" }));
    await waitFor(() => {
      expect(document.activeElement).toBe(screen.getByLabelText("OpenAI API key"));
    });
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    await waitFor(() => {
      expect(document.activeElement).toBe(screen.getByRole("button", { name: "Replace" }));
    });
  });

  it("has tabs, and opens the one in the address", async () => {
    const user = await open("/settings");
    expect(screen.getByRole("tab", { name: "General", selected: true })).toBeTruthy();
    expect(screen.getByRole("switch", { name: soundSwitch })).toBeTruthy();
    expect(screen.queryByRole("radio", { name: /^Claude/ })).toBeNull();

    await user.click(screen.getByRole("tab", { name: "Shortcuts" }));
    expect(window.location.hash).toBe("#/settings/shortcuts");
    expect(screen.getAllByRole("button", { name: /for push-to-talk$/ }).length).toBeGreaterThan(0);
    expect(screen.queryByRole("switch", { name: soundSwitch })).toBeNull();

    cleanup();
    await open("/settings/about");
    expect(screen.getByRole("tab", { name: "About", selected: true })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Open the source code" })).toBeTruthy();
  });

  it("chooses a theme, and goes back to the system's", async () => {
    const user = await open("/settings");
    const root = document.documentElement;
    expect(root.dataset.theme).toBeUndefined();
    const pick = async (name: string) => {
      const themes = within(screen.getByRole("radiogroup", { name: "Theme" }));
      await user.click(themes.getByRole("radio", { name }));
    };
    await pick("Dark");
    await waitFor(() => {
      expect(root.dataset.theme).toBe("dark");
    });
    expect(app.data.state.settings.theme).toBe(Theme.ThemeDark);
    await pick("Light");
    await waitFor(() => {
      expect(root.dataset.theme).toBe("light");
    });
    await pick("System");
    await waitFor(() => {
      expect(root.dataset.theme).toBeUndefined();
    });
  });

  it("tests the microphone under its name", async () => {
    const user = await open("/settings");
    expect(screen.queryByLabelText("Sound level")).toBeNull();
    await user.click(screen.getByRole("button", { name: "Test" }));
    expect(screen.getByLabelText("Sound level")).toBeTruthy();
    // The same button stops it.
    await user.click(screen.getByRole("button", { name: "Stop" }));
    expect(screen.queryByLabelText("Sound level")).toBeNull();
  });

  it("goes from the sidebar's card to the field that fixes it", async () => {
    app.data.state.hasOpenaiKey = false;
    const user = await open("/settings/transcription");
    await user.click(await screen.findByRole("button", { name: /No OpenAI key.*Add key/ }));
    expect(document.activeElement).toBe(screen.getByLabelText("OpenAI API key"));
  });

  it("says on Home that a paused model keeps it from dictating", async () => {
    app.data.state.settings.mode = Mode.ModeLocal;
    // Both the sidebar and the page ask for it.
    app.services.Model.Status.mockResolvedValue({
      state: State.StateMissing,
      done: 308e6,
      total: 670e6,
    });
    const totals = { ...nothing, dictations: 12, words: 400 };
    app.services.Usage.Summary.mockResolvedValueOnce({
      today: totals,
      week: totals,
      month: totals,
      allTime: totals,
      days: [],
      todayByHour: [],
      ...noHistory,
      pricesUpdated: "2026-12-20",
    });
    app.data.history = [dictation(1, "Book the dentist")];
    const user = await open("/");
    app.services.Model.Status.mockResolvedValue({
      state: State.StateMissing,
      done: 0,
      total: 670e6,
    });
    const main = within(screen.getByRole("main"));
    expect(
      await main.findByText("Dictation is paused: the speech model’s download stopped at 45%."),
    ).toBeTruthy();
    app.services.Model.Download.mockClear();
    await user.click(main.getByRole("button", { name: "Resume" }));
    expect(app.services.Model.Download).toHaveBeenCalledOnce();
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
    await user.click(screen.getByRole("button", { name: "Clear all history" }));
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
    const sounds = screen.getByRole("switch", { name: soundSwitch });
    await user.click(sounds);
    expect(await screen.findByText("Disk full.")).toBeTruthy();
    await waitFor(() => {
      expect(sounds.getAttribute("aria-checked")).toBe("true");
    });
  });

  it("tells screen readers what each mode compares", async () => {
    await open("/settings/transcription");
    const radio = await screen.findByRole("radio", { name: "Claude" });
    const described = (radio.getAttribute("aria-describedby") ?? "")
      .split(" ")
      .map((id) => document.getElementById(id)?.textContent)
      .join(" ");
    expect(described).toContain("Private speech, AI cleanup");
    expect(described).toContain("Speech stays here");
    expect(described).toContain("Claude cleans up the text");
    expect(described).toContain("Usually under $1 a month");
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

  it("saves a pasted key at once, and a typed one with Save", async () => {
    app.data.state.hasOpenaiKey = false;
    const user = await open("/settings/transcription");
    const field = await screen.findByLabelText("OpenAI API key", { selector: "input" });
    const save = screen.getByRole("button", { name: "Save key" });
    expect(save.getAttribute("aria-disabled")).toBe("true");
    // The paste button inside the field is named for what it pastes, as a 28 px target.
    expect(screen.getByRole("button", { name: "Paste key" }).className).toContain("size-7");
    await user.type(field, "sk");
    expect(save.getAttribute("aria-disabled")).toBeNull();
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
    expect(screen.getByText("Kept in your system’s keyring")).toBeTruthy();
  });

  it("shows why a key wasn't saved", async () => {
    app.data.state.hasOpenaiKey = false;
    const user = await open("/settings/transcription");
    app.services.Settings.SaveKey.mockRejectedValueOnce(new Error("Couldn't reach OpenAI."));
    await user.type(screen.getByLabelText("OpenAI API key", { selector: "input" }), "sk-test");
    await user.click(screen.getByRole("button", { name: "Save key" }));
    expect((await screen.findByRole("alert")).textContent).toBe("Couldn’t reach OpenAI.");
  });

  it("works without a keyring and says so where the key goes", async () => {
    Object.assign(app.data.state, {
      hasOpenaiKey: false,
      keyringError: "Couldn't open your system's keyring. Unlock it and try again.",
    });
    await open("/settings/transcription");
    expect(screen.getByRole("alert").textContent).toBe(
      "Couldn’t open your system’s keyring. Unlock it and try again.",
    );
    const field = screen.getByLabelText("OpenAI API key", { selector: "input" });
    expect(field.getAttribute("aria-invalid")).toBe("true");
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
    expect(screen.queryByRole("switch", { name: "Share an anonymous install count" })).toBeNull();
    cleanup();
    app.services.About.CountsInstalls.mockResolvedValueOnce(true);
    const user = await open("/settings");
    const count = await screen.findByRole("switch", { name: "Share an anonymous install count" });
    expect(count.getAttribute("aria-checked")).toBe("false");
    await user.click(count);
    await waitFor(() => {
      expect(app.data.state.settings.telemetry).toBe(true);
    });
  });
});

describe("dictionary", () => {
  it("edits a word with the keyboard", async () => {
    const user = await open("/dictionary");
    await user.click(await screen.findByRole("button", { name: "Edit Supabase" }));
    const row = within(screen.getByRole("form", { name: "Change Supabase" }));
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
    await list.findByRole("button", { name: "Edit Supabase" });
    const headers = [...(list.getByText("Word").parentElement?.children ?? [])].map(
      (c) => c.textContent,
    );
    expect(headers).toEqual(["Word", "Also heard as"]);
    const line = list.getAllByRole("listitem").at(-1);
    expect([...(line?.querySelectorAll("p") ?? [])].map((p) => p.textContent)).toEqual([
      "Supabase",
      "also heard as super base",
    ]);
    expect(
      screen.getByText(
        "If Voocl keeps mishearing a word, add what it hears too. Applies in every mode.",
      ),
    ).toBeTruthy();
  });

  it("has the form open while the dictionary is empty", async () => {
    app.services.Vocabulary.Words.mockResolvedValueOnce([]);
    const user = await open("/dictionary");
    const form = within(await screen.findByRole("form", { name: "Add word" }));
    const word = form.getByRole("textbox", { name: "Word" });
    // It's a part of the page: it doesn't take the focus, and nothing closes it.
    expect(document.activeElement).not.toBe(word);
    expect(form.queryByRole("button", { name: "Cancel" })).toBeNull();
    expect(screen.getAllByRole("button", { name: "Add word" })).toHaveLength(1);
    await user.type(word, "Voocl{Enter}");
    await waitFor(() => {
      expect(app.services.Vocabulary.SaveWord).toHaveBeenCalledWith({
        id: 0,
        word: "Voocl",
        soundsLike: "",
      });
    });
    expect(await screen.findByText("Added “Voocl”")).toBeTruthy();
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
    const line = (await list.findByRole("button", { name: "Edit sign off" })).closest("li");
    expect(line?.querySelectorAll("p")[1]?.textContent).toBe("Best,\nSam");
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
    // What was typed isn't lost.
    expect(await screen.findByText("Word not added")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Undo" }));
    const again = within(await screen.findByRole("form", { name: "Add word" }));
    expect(again.getByRole("textbox", { name: "Word" })).toHaveProperty("value", "Grafana");
  });

  it("offers back what was typed when another entry is edited", async () => {
    const user = await open("/dictionary");
    await user.click(await screen.findByRole("button", { name: "Add word" }));
    await user.type(screen.getByRole("textbox", { name: "Word" }), "Grafana");
    await user.click(screen.getByRole("button", { name: "Edit Supabase" }));
    expect(screen.getByRole("form", { name: "Change Supabase" })).toBeTruthy();
    expect(await screen.findByText("Word not added")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Undo" }));
    const form = within(await screen.findByRole("form", { name: "Add word" }));
    expect(form.getByRole("textbox", { name: "Word" })).toHaveProperty("value", "Grafana");
  });

  it("keeps an open form's text while another page is open", async () => {
    const user = await open("/dictionary");
    await user.click(await screen.findByRole("button", { name: "Add word" }));
    await user.type(screen.getByRole("textbox", { name: "Word" }), "Grafana");
    await user.click(screen.getByRole("link", { name: "Usage" }));
    expect(await screen.findByRole("heading", { level: 1, name: "Usage" })).toBeTruthy();
    await user.click(screen.getByRole("link", { name: "Dictionary" }));
    const form = within(await screen.findByRole("form", { name: "Add word" }));
    expect(form.getByRole("textbox", { name: "Word" })).toHaveProperty("value", "Grafana");
    // Closed on purpose, it's not open again the next time.
    await user.click(form.getByRole("button", { name: "Cancel" }));
    await user.click(screen.getByRole("link", { name: "Usage" }));
    await user.click(screen.getByRole("link", { name: "Dictionary" }));
    await screen.findByRole("button", { name: "Edit Supabase" });
    expect(screen.queryByRole("form")).toBeNull();
  });

  it("says nothing when a form closes with nothing typed", async () => {
    const user = await open("/dictionary");
    await user.click(await screen.findByRole("button", { name: "Add word" }));
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("form", { name: "Add word" })).toBeNull();
    expect(screen.queryByText("Word not added")).toBeNull();
  });

  it("deletes a word at once, brings it back with Undo, and keeps the keyboard's place", async () => {
    app.services.Vocabulary.Words.mockResolvedValueOnce([
      { id: 1, word: "Grafana", soundsLike: "" },
      { id: 2, word: "Supabase", soundsLike: "super base" },
    ]);
    const user = await open("/dictionary");
    app.services.Vocabulary.Words.mockResolvedValueOnce([
      { id: 2, word: "Supabase", soundsLike: "super base" },
    ]);
    await user.click(await screen.findByRole("button", { name: "Delete Grafana" }));
    expect(await screen.findByText("Deleted “Grafana”")).toBeTruthy();
    await waitFor(() => {
      expect(document.activeElement).toBe(screen.getByRole("button", { name: "Edit Supabase" }));
    });
    await user.click(screen.getByRole("button", { name: "Undo" }));
    expect(app.services.Vocabulary.SaveWord).toHaveBeenCalledWith({
      id: 0,
      word: "Grafana",
      soundsLike: "",
    });
  });

  it("adds a snippet and keeps the form open for the next", async () => {
    const user = await open("/snippets");
    await user.click(await screen.findByRole("button", { name: "Add snippet" }));
    const form = screen.getByRole("form", { name: "Add snippet" });
    await user.type(within(form).getByRole("textbox", { name: "You say" }), "my address");
    // The text can have several lines; the hint says how.
    await user.type(within(form).getByRole("textbox", { name: "Voocl writes" }), "x");
    expect(within(form).getByText("Enter adds · Shift+Enter for a new line")).toBeTruthy();
    await user.clear(within(form).getByRole("textbox", { name: "Voocl writes" }));
    await user.type(within(form).getByRole("textbox", { name: "Voocl writes" }), "Lange Straße 12");
    await user.click(within(form).getByRole("button", { name: "Add snippet" }));
    await waitFor(() => {
      expect(app.services.Vocabulary.SaveSnippet).toHaveBeenCalledWith({
        id: 0,
        trigger: "my address",
        replacement: "Lange Straße 12",
      });
    });
    const next = await screen.findByRole("form", { name: "Add snippet" });
    // It was added: there's nothing to cancel, and nothing to bring back.
    expect(within(next).getByRole("button", { name: "Done" })).toBeTruthy();
    expect(screen.queryByText("Snippet not added")).toBeNull();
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
    apps: true,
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

  it("has styles for apps if it tells which one is used", async () => {
    app.data.state.desktop = ready;
    await open("/style");
    expect(screen.queryByText(/one style applies everywhere/)).toBeNull();
    expect(screen.getByRole("combobox", { name: "Add an app style" })).toBeTruthy();
  });

  it("has no styles for apps if it can't tell them apart", async () => {
    app.data.state.desktop = { ...ready, apps: false };
    await open("/style");
    expect(screen.getByText(/one style applies everywhere/)).toBeTruthy();
    expect(screen.queryByRole("combobox", { name: "Add an app style" })).toBeNull();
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
    expect(bar().getByRole("button", { name: "Skip" })).toBeTruthy();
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

  it("adds the key later, and then ends on Home, which asks for it", async () => {
    Object.assign(app.data.state, { hasOpenaiKey: false });
    app.data.state.settings.onboardingDone = false;
    app.runtime.Window.Close.mockClear();
    const press = pressLater();
    const user = await open("/");
    await user.click(screen.getByRole("button", { name: "Set up Voocl" }));
    await goOn(user);
    await user.click(await screen.findByRole("button", { name: "Add key later" }));
    await screen.findByRole("heading", { name: "Learn your shortcut" });
    press();
    await goOn(user);
    expect(await screen.findByRole("button", { name: "Add key" })).toBeTruthy();
    expect(app.data.state.settings.onboardingDone).toBe(true);
    expect(app.runtime.Window.Close).not.toHaveBeenCalled();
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

  it("downloads the model for the mode it starts with only on Continue", async () => {
    app.data.state.settings.onboardingDone = false;
    app.data.state.settings.mode = Mode.ModeLocal;
    app.services.Model.Status.mockResolvedValue({
      state: State.StateMissing,
      done: 0,
      total: 670e6,
    });
    const user = await open("/");
    await user.click(screen.getByRole("button", { name: "Set up Voocl" }));
    await user.click(screen.getByRole("button", { name: "Continue" }));
    expect(await screen.findByText("Continue starts the 670 MB download")).toBeTruthy();
    expect(app.services.Model.Download).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Continue" }));
    expect(app.services.Model.Download).toHaveBeenCalledOnce();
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
    expect(status()?.textContent).toBe("Kept in your system’s keyring");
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
    expect(screen.getByText("Watch the “um” and the correction disappear")).toBeTruthy();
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
