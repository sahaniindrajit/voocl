import { ChevronUp } from "lucide-react";
import { useEffect, useId, useState } from "react";
import { Keys } from "@/components/keys";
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
// The tray icons the app sets, for a light taskbar and for a dark one.
import trayDark from "../../../desktop/icons/tray-dark.png";
import trayLight from "../../../desktop/icons/tray-light.png";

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
  const waiting = wait !== undefined && !listening && !writing && pushToTalk !== "";
  const another = () => {
    setIdea(idea + 1);
    if (first !== undefined) {
      setSince(Date.now());
      setText("");
    }
  };

  // Off, the left of the bar says what turns the main button on; on, that Enter starts. Skip
  // keeps its place once done, unseen, so Back and the main button never move.
  let note = "Dictate to continue";
  if (first === undefined && wait !== undefined) note = waitNote[wait.state];
  if (first !== undefined) note = pushToTalk === "" ? "No shortcut yet" : "Press Enter to start";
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
            // At the box's top in every state; the model's line across the box's inner width.
            <p
              id={hintId}
              aria-live="polite"
              className={`pointer-events-none absolute inset-x-5 text-md ${
                waiting ? "top-4 px-3 py-2.5" : "top-4 px-3.5 py-2.5"
              }`}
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

/**
 * After the first dictation: where Voocl stays, on one line, next to a strip
 * of the Windows taskbar's corner, which hides new tray icons behind its ^.
 */
function KeepsRunning() {
  const { pushToTalk } = useShortcuts();
  if (pushToTalk === "") return null;
  return (
    <p className="mt-4 flex animate-reveal items-center gap-3 rounded-lg border border-outline bg-paper px-4 py-3 text-md shadow-card">
      {!isMac && <TaskbarCorner />}
      {/* Where it is, then where to look if it's hidden, each on a line of its own. */}
      <span>
        <span className="block">Voocl lives in your {isMac ? "menu bar" : "tray"}.</span>
        {!isMac && (
          <span className="block text-pencil">
            If you don’t see it, check the{" "}
            <ChevronUp
              className="inline size-3.5 -translate-y-px align-middle text-ink"
              strokeWidth={2.25}
              aria-label="Show hidden icons"
            />{" "}
            menu.
          </span>
        )}
      </span>
    </p>
  );
}

/**
 * The taskbar's corner, 28 px tall with 6 px corners, as the theme's taskbar
 * looks: in light, #F3F3F3 with a 1 px #E1E1E1 outline and the dark tray icon;
 * in dark, #202020 with a white 12% outline and the light one. The ^ for
 * hidden icons, the real tray asset at 16 px, as the taskbar draws it, and a
 * clock, 11 px at 70%.
 */
function TaskbarCorner() {
  return (
    <span
      aria-hidden="true"
      className="flex h-7 shrink-0 items-center gap-1.5 rounded-[6px] border border-[#E1E1E1] bg-[#F3F3F3] px-2 text-black dark:border-white/12 dark:bg-[#202020] dark:text-white"
    >
      <ChevronUp className="size-2.5 opacity-80" strokeWidth={2.5} />
      <img src={trayDark} alt="" width={16} height={16} className="size-4 dark:hidden" />
      <img src={trayLight} alt="" width={16} height={16} className="hidden size-4 dark:block" />
      <span className="ml-0.5 text-[11px] leading-none tabular-nums opacity-70">3:12 PM</span>
    </span>
  );
}

/** A line of text on its way: a quiet green bar with a light passing over it; in dark 2:1 or more on the paper. */
const skeleton =
  "block h-2.5 rounded-full bg-[linear-gradient(90deg,color-mix(in_oklab,var(--brand-ink)_var(--lo),transparent)_35%,color-mix(in_oklab,var(--brand-ink)_var(--hi),transparent)_50%,color-mix(in_oklab,var(--brand-ink)_var(--lo),transparent)_65%)] bg-[length:300%_100%] [--hi:25%] [--lo:15%] animate-[shimmer_1.2s_linear_infinite] motion-reduce:animate-none dark:[--hi:42%] dark:[--lo:30%]";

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
  downloading: "It keeps downloading",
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
  // Downloading, what to do once it's there; paused or missing, a button that gets it here.
  if (wait !== undefined) return <ModelWaitHint wait={wait} then={keys} />;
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
