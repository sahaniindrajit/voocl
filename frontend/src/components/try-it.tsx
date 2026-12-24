import { useEffect, useId, useState } from "react";
import { Keys } from "@/components/keys";
import { TrayIcon } from "@/components/mark";
import { ModelWaitHint } from "@/components/model-wait";
import { type StepNav, StepFrame } from "@/components/setup/step-frame";
import { TryPhrase } from "@/components/setup/try-phrase";
import { Button } from "@/components/ui/button";
import { useCountsInstalls } from "@/hooks/use-counts-installs";
import { useEnter } from "@/hooks/use-enter";
import { useHistory } from "@/hooks/use-history";
import { useModel } from "@/hooks/use-model";
import { type ModelWait, useModelWait } from "@/hooks/use-model-wait";
import { SessionState, useSessionState } from "@/hooks/use-session-state";
import { Mode, useSettings } from "@/hooks/use-settings";
import { useShortcuts } from "@/hooks/use-shortcuts";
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
  const wait = useModelWait();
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

  // Off, the left of the bar says what turns the main button on; on, that Enter starts. Skip
  // keeps its place once done, unseen, so Back and the main button never move.
  let note = "Dictate it to finish";
  if (first === undefined && wait !== undefined) note = waitNote[wait.state];
  if (first !== undefined)
    note =
      pushToTalk === ""
        ? "Add a shortcut in Settings to dictate in any app"
        : "Press Enter to start";
  useEnter(first !== undefined, onFinish);

  return (
    <StepFrame
      nav={nav}
      title="Your first dictation"
      intro="Read a sentence aloud, and watch it turn into clean text"
      note={note}
      skip={{ label: "Skip for now", onClick: onFinish, hidden: first !== undefined }}
      primary={{
        label: "Start using Voocl",
        onClick: onFinish,
        disabled: first === undefined,
        focus: done,
      }}
    >
      <div className="rounded-lg border border-outline bg-paper shadow-card">
        <div className="px-5 pt-3 pb-4">
          <TryPhrase idea={idea} result={first} onAnother={another} />
        </div>
        <div className={`relative border-t border-rule px-5 pt-4 ${done ? "pb-4" : "pb-5"}`}>
          {done && (
            <p
              id={wroteId}
              className="mb-1 animate-[reveal_150ms_ease-out_450ms_both] text-sm text-pencil"
            >
              Voocl wrote
            </p>
          )}
          {/* Done, the text is as tall as it is, with nothing under it but the padding. */}
          <textarea
            autoFocus
            rows={done ? 1 : 3}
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
                ? "block field-sizing-content w-full animate-[reveal_150ms_ease-out_450ms_both] resize-none bg-transparent text-lg font-semibold tracking-[-0.01em] text-ink outline-none select-text"
                : `block w-full resize-none rounded-md border bg-paper px-3.5 py-2.5 text-base outline-none select-text focus:shadow-[0_0_0_1px_var(--leaf)] ${
                    listening
                      ? "border-live caret-transparent focus:border-live focus:shadow-[0_0_0_1px_var(--live)]"
                      : `border-field hover:border-control focus:border-leaf ${writing ? "caret-transparent" : ""}`
                  }`
            }
          />
          {text === "" && (
            <p
              id={hintId}
              aria-live="polite"
              className="pointer-events-none absolute inset-x-5 top-4 px-3.5 py-2.5 text-md"
            >
              {listening ? (
                <Listening />
              ) : writing ? (
                <Writing />
              ) : (
                <Hint focused={focused} wait={wait} />
              )}
            </p>
          )}
        </div>
      </div>
      {first !== undefined && <KeepsRunning />}
      <InstallCount />
    </StepFrame>
  );
}

/** After the first dictation: where Voocl stays, and how to use it anywhere, on one line. */
function KeepsRunning() {
  const { pushToTalk } = useShortcuts();
  if (pushToTalk === "") return null;
  return (
    <p className="mt-4 flex animate-reveal items-center gap-3 rounded-lg border border-outline bg-paper px-4 py-3 text-md shadow-card">
      {/*
       * The real tray asset, 14 px, centered on a strip of dark taskbar (36 × 22 px, 4 px
       * corners), so it reads as the taskbar rather than an app's tile, in both themes.
       */}
      <span className="grid h-5.5 w-9 shrink-0 place-items-center rounded-[4px] bg-[#1E1F24] dark:bg-[#2A2C31] dark:ring-1 dark:ring-white/12">
        <TrayIcon className="size-3.5 text-[#F3F4F6]" />
      </span>
      <span>
        Voocl lives in your {isMac ? "menu bar" : "tray"}. Open any app, hold{" "}
        <Keys shortcut={pushToTalk} muted className="mx-0.5" /> and talk.
      </span>
    </p>
  );
}

/** A line of text on its way: a quiet green bar with a light passing over it. */
const skeleton =
  "block h-2.5 rounded-full bg-[linear-gradient(90deg,color-mix(in_oklab,var(--brand-ink)_15%,transparent)_35%,color-mix(in_oklab,var(--brand-ink)_25%,transparent)_50%,color-mix(in_oklab,var(--brand-ink)_15%,transparent)_65%)] bg-[length:300%_100%] animate-[shimmer_1.2s_linear_infinite] motion-reduce:animate-none";

/** Inside the box after the shortcut is let go, while the text is cleaned up. */
function Writing() {
  return (
    <span className="block">
      <span className="font-medium text-pencil">Cleaning up…</span>
      <span aria-hidden="true" className="mt-2.5 block space-y-2">
        <span className={`${skeleton} w-[88%]`} />
        <span className={`${skeleton} w-[64%]`} />
      </span>
    </span>
  );
}

/** The delays of the voice's bars while listening, so they move out of step. */
const voice = [0, 140, 280, 70, 210];

/** Inside the box while the shortcut is held: the voice, in ink inside the red outline, and how to finish. */
function Listening() {
  return (
    <span className="flex items-center gap-2.5 text-pencil">
      <span aria-hidden="true" className="flex h-4 items-center gap-[3px]">
        {voice.map((delay) => (
          <span
            key={delay}
            style={{ animationDelay: `${String(delay)}ms` }}
            className="h-full w-[3px] animate-[demo-level_420ms_ease-in-out_infinite] rounded-full bg-ink motion-reduce:animate-none"
          />
        ))}
      </span>
      <span>
        <span className="font-medium text-ink">Listening…</span> let go when you’re done
      </span>
    </span>
  );
}

/** The bar's note while the speech model isn't there yet, so nothing can be dictated. */
const waitNote: Record<ModelWait["state"], string> = {
  downloading: "Waiting for the model",
  paused: "Resume the model first",
  missing: "Get the model first",
};

/** Inside the empty box: what to do, or why it can't work yet. */
function Hint({ focused, wait }: { focused: boolean; wait: ModelWait | undefined }) {
  const { settings } = useSettings();
  const { pushToTalk } = useShortcuts();
  const { status } = useModel();
  if (pushToTalk === "")
    return (
      <span className="text-pencil">
        Voocl has no shortcut yet. You can finish and add one in Settings.
      </span>
    );
  const keys = (
    <>
      Hold <Keys shortcut={pushToTalk} muted className="mx-0.5" /> and read the sentence above
    </>
  );
  // Until the model's status is known, nothing, so the hint doesn't flicker.
  if (settings.mode !== Mode.ModeOpenAI && status === undefined) return "\u00a0";
  if (wait !== undefined) {
    // Downloading, what to do once it's there, dimmed; paused or missing, how to get it.
    const then =
      wait.state === "downloading" ? (
        <span className="opacity-70">{keys}</span>
      ) : (
        `Go back to ${wait.state === "paused" ? "resume" : "get"} it, or skip for now.`
      );
    return <ModelWaitHint wait={wait} then={then} />;
  }
  if (!focused) return <span className="text-pencil">Click here first</span>;
  return <span className="text-pencil">{keys}</span>;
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
