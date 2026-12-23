import { useEffect, useRef, useState } from "react";
import { ModePicker } from "@/components/settings/mode-picker";
import { type StepNav, StepFrame } from "@/components/setup/step-frame";
import { ModelState, useModel } from "@/hooks/use-model";
import { Account, Mode, useSettings } from "@/hooks/use-settings";
import { messageOf } from "@/lib/report-error";

/** How long "Key works" shows before the next step. */
const worksFor = 700;

/**
 * The mode step. The key is typed into the chosen card and saved by Continue;
 * the speech model starts downloading as soon as a mode needs it.
 */
export function ModeStep({ nav }: { nav: StepNav }) {
  const { settings, hasOpenaiKey, hasAnthropicKey, saveKey } = useSettings();
  const [draft, setDraft] = useState({ mode: settings.mode, key: "" });
  const [error, setError] = useState<string>();
  const [saving, setSaving] = useState(false);
  const [works, setWorks] = useState(false);
  useAutoDownload(settings.mode);
  useLater(works, nav.onNext, worksFor);

  const account =
    settings.mode === Mode.ModeOpenAI
      ? Account.OpenAI
      : settings.mode === Mode.ModeClaude
        ? Account.Anthropic
        : undefined;
  const saved = account === Account.OpenAI ? hasOpenaiKey : hasAnthropicKey;
  const needsKey = account !== undefined && !saved;
  const key = draft.mode === settings.mode ? draft.key.trim() : "";

  const next = () => {
    if (!needsKey) {
      nav.onNext();
      return;
    }
    if (key === "" || saving) return;
    setError(undefined);
    setSaving(true);
    saveKey(account, key)
      .then(
        () => {
          setWorks(true);
        },
        (e: unknown) => {
          setError(messageOf(e));
        },
      )
      .finally(() => {
        setSaving(false);
      });
  };

  // The chosen card shows the download, so the bar doesn't repeat it.
  let note = "";
  if (needsKey && key === "") note = "Paste your key to continue";

  return (
    <StepFrame
      nav={nav}
      title="Choose how Voocl writes"
      intro="Fast in the cloud, or private on this computer. You can switch later."
      note={note}
      primary={{
        label: "Continue",
        onClick: next,
        disabled: (needsKey && key === "") || saving || works,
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
          check: saving ? "checking" : works ? "works" : undefined,
          onSubmit: next,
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
