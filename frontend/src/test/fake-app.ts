import { Tone } from "@bindings/internal/appicon";
import { Mode, Style, Theme } from "@bindings/internal/settings";
import { State } from "@bindings/internal/localmodel";
import { Permission } from "@bindings/internal/paste";
import type { AppIcon, Dictation, SettingsState } from "@bindings/services";
import { vi } from "vitest";

type Handler = (event: { data: unknown }) => void;

/** A stand-in for the Go side. Tests change its data and check its calls. */
export function createFakeApp() {
  const handlers = new Map<string, Set<Handler>>();
  const state: SettingsState = {
    hasOpenaiKey: true,
    hasAnthropicKey: false,
    keyringError: "",
    defaultModels: { openaiTranscribe: "t", openaiCleanup: "c", anthropicCleanup: "a" },
    desktop: null,
    accessibility: Permission.PermissionNone,
    settings: {
      version: 3,
      mode: Mode.ModeOpenAI,
      style: Style.StyleClean,
      appStyles: [],
      programming: false,
      translateTo: "",
      pressEnter: false,
      models: { openaiTranscribe: "t", openaiCleanup: "c", anthropicCleanup: "a" },
      shortcuts: {
        pushToTalk: ["Ctrl+Alt"],
        handsFree: ["Ctrl+Alt+Space"],
        pasteLast: [],
        copyLast: [],
        editSelection: ["Alt+Shift+E"],
      },
      microphoneId: "",
      sounds: true,
      muteMedia: false,
      launchAtStartup: true,
      alwaysShowBar: false,
      historyRetentionDays: 30,
      telemetry: false,
      onboardingDone: true,
      theme: Theme.ThemeSystem,
    },
  };
  const data = { state, history: [] as Dictation[], icons: [] as AppIcon[] };
  const emit = (name: string, payload?: unknown) => {
    handlers.get(name)?.forEach((h) => {
      h({ data: payload });
    });
  };
  const nothing = () => Promise.resolve();

  return {
    data,
    emit,
    runtime: {
      Events: {
        On: (name: string, handler: Handler) => {
          const set = handlers.get(name) ?? new Set();
          handlers.set(name, set.add(handler));
          return () => set.delete(handler);
        },
      },
      Window: { Close: vi.fn(nothing) },
      Create: {},
    },
    services: {
      Settings: {
        Get: vi.fn(() => Promise.resolve(structuredClone(data.state))),
        Update: vi.fn((settings: SettingsState["settings"]) => {
          data.state = { ...data.state, settings };
          return Promise.resolve();
        }),
        Languages: vi.fn(() => Promise.resolve([{ code: "es", name: "Spanish" }])),
        UseShortcutPreset: vi.fn(nothing),
        SaveKey: vi.fn(nothing),
        DeleteKey: vi.fn(nothing),
        // Waits for a key press until a test says which, or it's canceled.
        CaptureShortcut: vi.fn(() =>
          Object.assign(new Promise<{ shortcut: string; usedFor: string }>(() => undefined), {
            cancel: () => undefined,
          }),
        ),
        AskDesktop: vi.fn(nothing),
        AskAccessibility: vi.fn(nothing),
        ConfigureShortcuts: vi.fn(nothing),
        Microphones: vi.fn(() => Promise.resolve([])),
        StartMicrophoneTest: vi.fn(nothing),
        StopMicrophoneTest: vi.fn(nothing),
        MicrophoneLevel: vi.fn(() => Promise.resolve(0)),
      },
      Model: {
        Status: vi.fn(() => Promise.resolve({ state: State.StateMissing, done: 0, total: 670e6 })),
        Download: vi.fn(nothing),
        Pause: vi.fn(nothing),
        Remove: vi.fn(nothing),
      },
      History: {
        List: vi.fn((search: string, _before: number, limit: number) =>
          Promise.resolve(data.history.filter((d) => d.text.includes(search)).slice(0, limit)),
        ),
        Count: vi.fn(() => Promise.resolve(data.history.length)),
        Copy: vi.fn(nothing),
        Paste: vi.fn(nothing),
        Delete: vi.fn(nothing),
        Restore: vi.fn(nothing),
        Clear: vi.fn(nothing),
      },
      Vocabulary: {
        Words: vi.fn(() =>
          Promise.resolve([{ id: 1, word: "Supabase", soundsLike: "super base" }]),
        ),
        SaveWord: vi.fn(nothing),
        DeleteWord: vi.fn(nothing),
        Snippets: vi.fn(() =>
          Promise.resolve<{ id: number; trigger: string; replacement: string }[]>([]),
        ),
        SaveSnippet: vi.fn(nothing),
        DeleteSnippet: vi.fn(nothing),
      },
      Usage: { Summary: vi.fn() },
      Apps: {
        Open: vi.fn(() =>
          Promise.resolve([
            { app: "slack.exe", name: "Slack", picture: { src: "", tone: Tone.Mixed } },
          ]),
        ),
        Icons: vi.fn(() => Promise.resolve(data.icons)),
      },
      About: {
        OpenLink: vi.fn(nothing),
        Version: vi.fn(() => Promise.resolve("1.0.0")),
        CountsInstalls: vi.fn(() => Promise.resolve(false)),
        UpdateReady: vi.fn(() => Promise.resolve("")),
        RestartToUpdate: vi.fn(nothing),
      },
    },
  };
}
