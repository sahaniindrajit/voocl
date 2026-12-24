import { useEffect, useRef, useState } from "react";
import { ModePicker } from "@/components/settings/mode-picker";
import { type StepNav, StepFrame } from "@/components/setup/step-frame";
import { useEnter } from "@/hooks/use-enter";
import { ModelState, useModel } from "@/hooks/use-model";
import { Account, Mode, useSettings } from "@/hooks/use-settings";
import { messageOf } from "@/lib/report-error";

/** How long "Key saved" shows before the next step, after Continue saved it. */
const savedFor = 700;

/**
 * The mode step. The key goes into the chosen card: pasted, it's checked and
 * saved at once, as in the settings; typed, Continue or Enter saves it. The
 * speech model starts downloading as soon as a mode needs it.
 */
export function ModeStep({ nav }: { nav: StepNav }) {
  const { settings, hasOpenaiKey, hasAnthropicKey, saveKey } = useSettings();
  const [draft, setDraft] = useState({ mode: settings.mode, key: "" });
  const [error, setError] = useState<string>();
  const [saving, setSaving] = useState(false);
  // Once saved: go on by itself after Continue, or wait for it after a paste.
  const [savedIn, setSaved] = useState<{ mode: Mode; then: "advance" | "stay" }>();
  const saved = savedIn?.mode === settings.mode ? savedIn.then : undefined;
  useAutoDownload(settings.mode);
  useLater(saved === "advance", nav.onNext, savedFor);

  const account =
    settings.mode === Mode.ModeOpenAI
      ? Account.OpenAI
      : settings.mode === Mode.ModeClaude
        ? Account.Anthropic
        : undefined;
  const hasKey = account === Account.OpenAI ? hasOpenaiKey : hasAnthropicKey;
  const needsKey = account !== undefined && !hasKey;
  const key = draft.mode === settings.mode ? draft.key.trim() : "";

  const save = (value: string, then: "advance" | "stay") => {
    if (account === undefined || value === "" || saving) return;
    setError(undefined);
    setSaving(true);
    saveKey(account, value)
      .then(
        () => {
          setSaved({ mode: settings.mode, then });
        },
        (e: unknown) => {
          setError(messageOf(e));
        },
      )
      .finally(() => {
        setSaving(false);
      });
  };
  const next = () => {
    if (needsKey) save(key, "advance");
    else nav.onNext();
  };

  const off = (needsKey && key === "") || saving || saved === "advance";
  // Off, the bar says what turns Continue on; on, that Enter goes on too.
  let note = "";
  if (needsKey && key === "") note = "Paste your key to continue";
  else if (!off) note = "Press Enter to continue";
  useEnter(!off, next);

  return (
    <StepFrame
      nav={nav}
      title="Choose how Voocl writes"
      intro="Fast in the cloud, or private on this computer. You can switch later."
      note={note}
      primary={{
        label: "Continue",
        onClick: next,
        disabled: off,
        focus: saved === "stay",
      }}
    >
      <ModePicker
        keyDraft={{
          value: draft.mode === settings.mode ? draft.key : "",
          onChange: (value) => {
            setError(undefined);
            setDraft({ mode: settings.mode, key: value });
          },
          error,
          check: saving ? "checking" : saved !== undefined ? "saved" : undefined,
          onSubmit: next,
          onPaste: (value) => {
            setDraft({ mode: settings.mode, key: value });
            save(value, "stay");
          },
        }}
      />
    </StepFrame>
  );
}

/** Once on, calls go after a moment: here, to see that the key works before the next step. */
function useLater(on: boolean, go: () => void, ms: number) {
  // The latest go, so new renders don't restart the wait.
  const latest = useRef(go);
  useEffect(() => {
    latest.current = go;
  });
  useEffect(() => {
    if (!on) return;
    const timer = setTimeout(() => {
      latest.current();
    }, ms);
    return () => {
      clearTimeout(timer);
    };
  }, [on, ms]);
}

/** Starts the speech model's download once a mode that needs it is chosen. */
function useAutoDownload(mode: Mode) {
  const { status, download } = useModel();
  const missing = status?.state === ModelState.StateMissing && status.done === 0;
  useEffect(() => {
    // Only a download never started: one the user paused stays paused.
    if (mode !== Mode.ModeOpenAI && missing) download();
    // download is new on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, missing]);
}
