import { act, cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { DesktopStatus } from "@bindings/internal/hotkey";
import { State } from "@bindings/internal/localmodel";
import { Permission } from "@bindings/internal/paste";
import { Mode, Style } from "@bindings/internal/settings";
import type { Dictation } from "@bindings/services";
import App from "./App";
import { createFakeApp } from "./test/fake-app";

const app = await vi.hoisted(async () => {
  const { createFakeApp } = await import("./test/fake-app");
  return createFakeApp();
});
vi.mock("@wailsio/runtime", () => app.runtime);
vi.mock("@bindings/services", () => app.services);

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
    expect(await screen.findByText("Copied.")).toBeTruthy();

    await user.click(screen.getByRole("button", { name: /^More for the dictation/ }));
    await user.click(await screen.findByRole("menuitem", { name: "Details" }));
    expect(screen.getByText("um Book the dentist")).toBeTruthy();
    expect(screen.getByText(/in Slack/)).toBeTruthy();
  });

  it("says what was dictated today, and this week's numbers", async () => {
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
      pricesUpdated: "2026-12-20",
    });
    await open("/");
    expect(await screen.findByText("14 dictations today · 412 words")).toBeTruthy();
    expect(screen.getByText("3,104")).toBeTruthy();
    expect(screen.getByText("1 h 30 min")).toBeTruthy();
  });
});

describe("usage", () => {
  it("draws the words of each day in the period", async () => {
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
      pricesUpdated: "2026-12-20",
    });
    const user = await open("/usage");
    const week = await screen.findByRole("group", { name: /^Words per day/ });
    expect(within(week).getAllByRole("button")).toHaveLength(7);
    expect(within(week).getByRole("button", { name: "Today: 412 words" })).toBeTruthy();

    await user.click(screen.getByRole("tab", { name: "30 days" }));
    const month = await screen.findByRole("group", { name: /^Words per day/ });
    expect(within(month).getAllByRole("button")).toHaveLength(30);
  });
});

describe("style", () => {
  it("chooses a style for one app and goes back", async () => {
    const user = await open("/style");
    await user.click(await screen.findByRole("combobox", { name: "Add an app" }));
    await user.click(await screen.findByRole("option", { name: "Slack" }));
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

  it("offers nothing that needs AI in Local mode", async () => {
    app.data.state.settings.mode = Mode.ModeLocal;
    await open("/style");
    expect(screen.queryByRole("combobox")).toBeNull();
    expect(screen.queryByRole("switch")).toBeNull();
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
    expect(await screen.findByLabelText("Anthropic key")).toBeTruthy();
    expect(await screen.findByRole("button", { name: "Download" })).toBeTruthy();
    expect(app.data.state.settings.mode).toBe(Mode.ModeClaude);
  });

  it("shows why a key wasn't saved", async () => {
    app.data.state.hasOpenaiKey = false;
    const user = await open("/settings/transcription");
    app.services.Settings.SaveKey.mockRejectedValueOnce(new Error("Couldn't reach OpenAI."));
    await user.type(screen.getByLabelText("OpenAI key", { selector: "input" }), "sk-test");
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
    await user.type(row.getByRole("textbox", { name: "Word or name" }), " Inc{Enter}");
    await waitFor(() => {
      expect(app.services.Vocabulary.SaveWord).toHaveBeenCalledWith({
        id: 1,
        word: "Supabase Inc",
        soundsLike: "super base",
      });
    });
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
    expect(screen.queryByRole("button", { name: "Continue" })).toBeNull();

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
    expect(await screen.findByRole("button", { name: "Continue" })).toBeTruthy();
    expect(screen.queryByText(/only with Accessibility/)).toBeNull();
  });

  it("asks in the settings until it's allowed", async () => {
    app.data.state.accessibility = Permission.PermissionUnasked;
    const user = await open("/settings");
    await user.click(screen.getByRole("link", { name: /Allow Accessibility/ }));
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
    expect(screen.queryByRole("button", { name: "Continue" })).toBeNull();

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
    expect(screen.getByText(/No shortcut for dictating yet/)).toBeTruthy();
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
    const user = await open("/");
    await user.click(screen.getByRole("button", { name: "Set up Voocl" }));
    await user.click(screen.getByRole("button", { name: "Continue" }));
    const next = await screen.findByRole("button", { name: "Continue" });
    await waitFor(() => {
      expect(next).toHaveProperty("disabled", false);
    });
    await user.click(next);
    const status = Promise.withResolvers<typeof downloading>();
    app.services.Model.Status.mockReturnValueOnce(status.promise);
    await user.click(screen.getByRole("button", { name: "Skip" }));
    expect(screen.getByRole("textbox", { name: "Dictate here" })).toBeTruthy();
    expect(screen.queryByText(/out loud/)).toBeNull();
    status.resolve(downloading);
    expect(await screen.findByText(/still downloading: 100 of 670 MB/)).toBeTruthy();
  });

  it("leads through all steps", async () => {
    Object.assign(app.data.state, { hasOpenaiKey: false });
    app.data.state.settings.onboardingDone = false;
    const user = await open("/");
    await user.click(screen.getByRole("button", { name: "Set up Voocl" }));
    await user.click(screen.getByRole("button", { name: "Continue" }));
    const next = await screen.findByRole("button", { name: "Continue" });
    expect(next).toHaveProperty("disabled", true); // no key yet

    // Continue checks and saves the key; there's no separate Save button.
    expect(screen.queryByRole("button", { name: "Save key" })).toBeNull();
    app.services.Settings.SaveKey.mockImplementationOnce(() => {
      app.data.state.hasOpenaiKey = true;
      return Promise.resolve();
    });
    await user.type(screen.getByLabelText("OpenAI key", { selector: "input" }), "sk-test");
    expect(next).toHaveProperty("disabled", false);
    await user.click(next);
    expect(app.services.Settings.SaveKey).toHaveBeenCalledWith("openai", "sk-test");
    expect(await screen.findByRole("heading", { name: "Learn your shortcut" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Continue" })).toHaveProperty("disabled", true);
    await user.click(screen.getByRole("button", { name: "Skip" }));
    await user.click(screen.getByRole("button", { name: "Skip for now" }));
    await waitFor(() => {
      expect(app.runtime.Window.Close).toHaveBeenCalled();
    });
    expect(app.data.state.settings.onboardingDone).toBe(true);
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

  it("has the user press the shortcut before going on", async () => {
    app.data.state.settings.onboardingDone = false;
    const pressed = (shortcut: string) =>
      Object.assign(Promise.resolve({ shortcut, usedFor: "" }), { cancel: () => undefined });
    app.services.Settings.CaptureShortcut.mockReturnValueOnce(pressed("Ctrl+Shift"));
    const user = await open("/");
    await user.click(screen.getByRole("button", { name: "Set up Voocl" }));
    await user.click(screen.getByRole("button", { name: "Continue" }));
    await user.click(await screen.findByRole("button", { name: "Continue" }));
    expect(await screen.findByText(/^Use Ctrl.*Shift instead\?$/)).toBeTruthy();
    expect(screen.getByRole("button", { name: /^Use Ctrl.*Shift$/ })).toBeTruthy();
    // The choice is made in the practice, so the bar offers no Continue meanwhile.
    expect(screen.queryByRole("button", { name: "Continue" })).toBeNull();

    app.services.Settings.CaptureShortcut.mockReturnValueOnce(pressed("Ctrl+Alt"));
    await user.click(screen.getByRole("button", { name: /^Try Ctrl.*Alt again$/ }));
    expect(await screen.findByText(/That’s it/)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Continue" })).toHaveProperty("disabled", false);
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
    await user.click(await screen.findByRole("button", { name: /^Use Ctrl/ }));
    await waitFor(() => {
      expect(app.data.state.settings.shortcuts.pushToTalk).toEqual(["Ctrl+Shift"]);
    });
    expect(await screen.findByText(/That’s it/)).toBeTruthy();
  });
});

describe("first dictation", () => {
  it("celebrates it and offers to start", async () => {
    app.data.state.settings.onboardingDone = false;
    const user = await open("/");
    await user.click(screen.getByRole("button", { name: "Set up Voocl" }));
    await user.click(screen.getByRole("button", { name: "Continue" }));
    await user.click(await screen.findByRole("button", { name: "Continue" }));
    await user.click(screen.getByRole("button", { name: "Skip" }));
    expect(screen.getByRole("button", { name: "Skip for now" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Start using Voocl" })).toHaveProperty(
      "disabled",
      true,
    );

    const before = screen.getByRole("blockquote").textContent;
    await user.click(screen.getByRole("button", { name: "Try another" }));
    expect(screen.getByRole("blockquote").textContent).not.toBe(before);

    app.data.history = [{ ...dictation(1, "Move the call to Thursday"), latencyMs: 820 }];
    act(() => {
      app.emit("history:changed");
    });
    expect(await screen.findByText("Done in 0.8 s · 3 words")).toBeTruthy();
    // What was said, with the word cleanup took out struck through, then the text.
    expect(screen.getByText("um").tagName).toBe("S");
    expect(screen.getByRole("blockquote").textContent).toBe("Move the call to Thursday");
    // The paste didn't reach the box here, so it shows the text from the history.
    expect(await screen.findByDisplayValue("Move the call to Thursday")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Start using Voocl" }));
    await waitFor(() => {
      expect(app.data.state.settings.onboardingDone).toBe(true);
    });
  });
});
