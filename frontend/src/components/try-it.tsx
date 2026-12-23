import { PanelBottom } from "lucide-react";
import { useEffect, useId, useState } from "react";
import { Keys } from "@/components/keys";
import { type StepNav, StepFrame } from "@/components/setup/step-frame";
import { TryPhrase } from "@/components/setup/try-phrase";
import { Button } from "@/components/ui/button";
import { useCountsInstalls } from "@/hooks/use-counts-installs";
import { useHistory } from "@/hooks/use-history";
import { ModelState, useModel } from "@/hooks/use-model";
import { SessionState, useSessionState } from "@/hooks/use-session-state";
import { Mode, useSettings } from "@/hooks/use-settings";
import { useShortcuts } from "@/hooks/use-shortcuts";
import { megabytes } from "@/lib/format";
import { isMac } from "@/lib/platform";
import { reportError } from "@/lib/report-error";

/** How long to wait for the paste before the box shows the text from the history. */
const pasteWait = 600;

/** The last step of the setup: a first dictation into a text box. */
export function TryIt({ nav, onFinish }: { nav: StepNav; onFinish: () => void }) {
  const { pushToTalk } = useShortcuts();
  const state = useSessionState();
  const [text, setText] = useState("");
  const [idea, setIdea] = useState(0);
  const [since, setSince] = useState(() => Date.now());
  const [focused, setFocused] = useState(true);
  const first = useFirstDictation(since);
  const hintId = useId();
  const wroteId = useId();
  useFillIn(first?.text, text, setText);
  const listening = state === SessionState.StateRecording;
  const writing = !listening && state !== SessionState.StateIdle;
  const done = first !== undefined && text !== "";
  const another = () => {
    setIdea(idea + 1);
    if (first !== undefined) {
      setSince(Date.now());
      setText("");
    }
  };

  let note: string | undefined;
  if (first === undefined) note = "Dictate it to finish";
  else if (pushToTalk === "") note = "Add a shortcut in Settings to dictate in any app";

  return (
    <StepFrame
      nav={nav}
      title="Your first dictation"
      intro="Read a sentence aloud, and watch it turn into clean text."
      note={note}
      skip={first === undefined ? { label: "Skip for now", onClick: onFinish } : undefined}
      primary={{
        label: "Start using Voocl",
        onClick: onFinish,
        disabled: first === undefined,
        focus: done,
      }}
    >
      <div className="rounded-lg border border-rule bg-paper">
        <div className="px-5 pt-3 pb-4">
          <TryPhrase idea={idea} result={first} onAnother={another} />
        </div>
        <div className="relative border-t border-rule px-5 pt-4 pb-5">
          {done && (
            <p id={wroteId} className="mb-1 text-xs font-medium text-pencil">
              Voocl wrote
            </p>
          )}
          <textarea
            autoFocus
            rows={done ? 2 : 3}
            aria-label={done ? undefined : "Dictate here"}
            aria-labelledby={done ? wroteId : undefined}
            aria-describedby={done ? undefined : hintId}
            value={text}
            onFocus={() => {
              setFocused(true);
            }}
            onBlur={() => {
              setFocused(false);
            }}
            onChange={(e) => {
              setText(e.target.value);
            }}
            className={
              done
                ? "block w-full animate-[reveal_200ms_ease-out_both] resize-none bg-transparent text-lg font-medium tracking-[-0.01em] text-ink outline-none select-text"
                : `block w-full resize-none rounded-md border bg-paper px-3.5 py-2.5 text-base outline-none select-text focus:border-leaf focus:ring-3 focus:ring-leaf/20 ${
                    listening ? "border-live" : "border-field hover:border-control"
                  }`
            }
          />
          {text === "" && (
            <p
              id={hintId}
              aria-live="polite"
              className="pointer-events-none absolute inset-x-5 top-4 px-3.5 py-2.5 text-md"
            >
              <Hint focused={focused} />
            </p>
          )}
          {(listening || writing) && (
            <p className="pointer-events-none absolute right-8 bottom-7.5 flex items-center gap-2 text-sm font-medium text-pencil">
              <span
                className={`size-2 animate-pulse rounded-full ${listening ? "bg-live" : "bg-leaf"}`}
              />
              {listening ? "Listening…" : "Writing…"}
            </p>
          )}
        </div>
      </div>
      {first !== undefined && <KeepsRunning />}
      <InstallCount />
    </StepFrame>
  );
}

/** After the first dictation: where Voocl stays, and how to use it anywhere. */
function KeepsRunning() {
  const { pushToTalk } = useShortcuts();
  if (pushToTalk === "") return null;
  return (
    <p className="mt-4 flex animate-reveal items-center gap-2 text-sm text-pencil">
      <PanelBottom className="size-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
      <span>
        Voocl keeps running in the {isMac ? "menu bar" : "taskbar tray"}. Hold{" "}
        <Keys shortcut={pushToTalk} muted /> in any app.
      </span>
    </p>
  );
}

/** Inside the empty box: what to do, or why it can't work yet. */
function Hint({ focused }: { focused: boolean }) {
  const { settings } = useSettings();
  const { pushToTalk } = useShortcuts();
  const { status } = useModel();
  const ready = settings.mode === Mode.ModeOpenAI || status?.state === ModelState.StateReady;
  if (pushToTalk === "")
    return (
      <span className="text-pencil">
        Voocl has no shortcut yet. You can finish and add one in Settings.
      </span>
    );
  if (ready) {
    if (!focused) return <span className="text-pencil">Click here first</span>;
    return (
      <span className="text-pencil">
        Hold <Keys shortcut={pushToTalk} muted className="mx-0.5" /> and read the sentence above
      </span>
    );
  }
  if (status === undefined) return "\u00a0"; // until the model's status is known
  return (
    <span className="text-pencil">
      The speech model is still downloading: {megabytes(status.done)} of {megabytes(status.total)}{" "}
      MB. Wait a moment, or finish and try it later.
    </span>
  );
}

function InstallCount() {
  const { settings, update } = useSettings();
  const countsInstalls = useCountsInstalls();
  if (!countsInstalls || !settings.telemetry) return null;
  return (
    <p className="mt-8 max-w-[60ch] text-sm text-pencil">
      Once a day, Voocl tells its makers that it’s in use: a random ID, its version and your
      operating system. Nothing else.{" "}
      <Button
        variant="text"
        className="text-ink"
        onClick={() => {
          update({ telemetry: false }).catch(reportError);
        }}
      >
        Switch off
      </Button>
    </p>
  );
}

/** The first dictation since a time, once there is one. */
function useFirstDictation(since: number) {
  const { entries } = useHistory("");
  return entries?.findLast((entry) => entry.createdAt >= since);
}

/**
 * If the paste didn't reach the box, such as when the window wasn't in front,
 * shows the dictated text there anyway.
 */
function useFillIn(dictated: string | undefined, text: string, setText: (text: string) => void) {
  useEffect(() => {
    if (dictated === undefined || text !== "") return;
    const timer = setTimeout(() => {
      setText(dictated);
    }, pasteWait);
    return () => {
      clearTimeout(timer);
    };
  }, [dictated, text, setText]);
}
