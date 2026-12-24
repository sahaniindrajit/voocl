import { useAccessibility } from "@/hooks/use-accessibility";
import { useDesktopAccess } from "@/hooks/use-desktop-access";
import { useMissingKey } from "@/hooks/use-missing-key";
import { useModel } from "@/hooks/use-model";
import { useModelWait } from "@/hooks/use-model-wait";
import { SessionState, useSessionState } from "@/hooks/use-session-state";
import { useSettings } from "@/hooks/use-settings";
import { useShortcuts } from "@/hooks/use-shortcuts";
import type { FixTarget } from "@/lib/focus-fix";
import { modeNames } from "@/lib/names";

/**
 * What fixes a problem: the action's name, and the page it's on and the control
 * there, or what it does in place, such as resuming the model's download.
 */
export type Fix = { label: string } & ({ href: string; target: FixTarget } | { act: () => void });

export type Status = {
  /** What it's doing: waiting, or listening or writing, when the voice's bars move. */
  sign: "ready" | "listening" | "writing" | "downloading";
  text: string;
  /** After the text, such as the mode, or how far the model's download got. */
  detail?: string;
  /** How far the model's download got, as a percentage, on a thin bar for line 2. */
  progress?: number;
  /** What keeps it from dictating: a sentence for the page, and what fixes it. */
  problem?: { says: string; fix: Fix };
};

/** Whether Voocl is ready, what it's doing, or what it still needs. */
export function useStatus(): Status {
  const state = useSessionState();
  const { settings } = useSettings();
  const missingKey = useMissingKey();
  const { download } = useModel();
  const wait = useModelWait();
  const { pushToTalk } = useShortcuts();
  const accessibility = useAccessibility();
  const desktop = useDesktopAccess();
  const settingsFix = (target: FixTarget): Fix => ({
    label: "Fix in Settings",
    href: "/settings/shortcuts",
    target,
  });
  const problem = (text: string, says: string, fix: Fix, detail?: string): Status => ({
    sign: "ready",
    text,
    detail,
    problem: { says, fix },
  });

  if (state === SessionState.StateRecording) return { sign: "listening", text: "Listening…" };
  if (state !== SessionState.StateIdle) return { sign: "writing", text: "Writing…" };
  if (missingKey !== undefined)
    return problem(`No ${missingKey} key`, `Dictation is paused: add your ${missingKey} key.`, {
      label: "Add key",
      href: "/settings/transcription",
      target: "key",
    });
  if (wait?.state === "missing")
    return problem("No speech model", "Dictation is paused: there’s no speech model yet.", {
      label: "Get the speech model",
      href: "/settings/transcription",
      target: "model",
    });
  const percent = `${String(wait?.percent)}%`;
  if (wait?.state === "paused")
    return problem(
      "Model paused",
      `Dictation is paused: the speech model’s download stopped at ${percent}.`,
      { label: "Resume", act: download },
      percent,
    );
  if (wait?.state === "downloading")
    return {
      sign: "downloading",
      text: "Downloading model",
      detail: percent,
      progress: wait.percent,
    };
  if (accessibility.missing)
    return problem(
      "Allow Accessibility",
      "Dictation is paused: allow Accessibility for Voocl.",
      settingsFix("permissions"),
    );
  if (desktop.canAsk)
    return desktop.missing === "pasting"
      ? problem("Allow Voocl to paste", "Voocl can’t paste yet.", settingsFix("permissions"))
      : problem("Allow shortcuts", "Voocl can’t use shortcuts yet.", settingsFix("permissions"));
  if (pushToTalk === "")
    return problem(
      "No dictation shortcut",
      "Dictation is paused: there’s no shortcut for it.",
      settingsFix("shortcut"),
    );
  return { sign: "ready", text: "Ready", detail: `${modeNames[settings.mode]} mode` };
}
