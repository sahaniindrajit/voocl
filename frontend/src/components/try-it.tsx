import { useEffect, useState } from "react";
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
import { reportError } from "@/lib/report-error";

/** How long to wait for the paste before the box shows the text from the history. */
const pasteWait = 600;

/** The last step of the setup: a first dictation into a text box. */
export function TryIt({ nav, onFinish }: { nav: StepNav; onFinish: () => void }) {
  const { pushToTalk } = useShortcuts();
  const state = useSessionState();
  const [text, setText] = useState("");
  const [idea, setIdea] = useState(0);
  const first = useFirstDictation();
  useFillIn(first?.text, text, setText);
  const listening = state === SessionState.StateRecording;
  const writing = !listening && state !== SessionState.StateIdle;

  return (
    <StepFrame
      nav={nav}
      title="Your first dictation"
      intro="Read a sentence aloud, and watch it turn into clean text."
      note={
        // While waiting, the line above the box says what to do.
        first === undefined ? (
          ""
        ) : pushToTalk === "" ? (
          "Add a shortcut in Settings to dictate in any app."
        ) : (
          <>
            Now hold <Keys shortcut={pushToTalk} muted /> in any app.
          </>
        )
      }
      actions={
        first === undefined ? (
          <>
            <Button variant="outline" onClick={onFinish}>
              Skip for now
            </Button>
            <Button disabled>Start using Voocl</Button>
          </>
        ) : (
          <Button onClick={onFinish}>Start using Voocl</Button>
        )
      }
    >
      <TryPhrase
        idea={idea}
        result={first}
        onAnother={() => {
          setIdea(idea + 1);
        }}
      />
      <p aria-live="polite" className="mt-6 mb-2 text-sm text-pencil">
        <Hint />
      </p>
      <div
        className={`relative rounded-lg border bg-paper transition-colors ${listening ? "border-live" : "border-control"}`}
      >
        <textarea
          autoFocus
          rows={3}
          aria-label="Dictate here"
          placeholder="Your words appear here"
          value={text}
          onChange={(e) => {
            setText(e.target.value);
          }}
          className="block w-full resize-none bg-transparent px-4 py-3 text-base outline-none select-text placeholder:text-pencil"
        />
        {(listening || writing) && (
          <p className="pointer-events-none absolute right-3 bottom-2.5 flex items-center gap-2 text-sm font-medium text-pencil">
            <span
              className={`size-2 animate-pulse rounded-full ${listening ? "bg-live" : "bg-leaf"}`}
            />
            {listening ? "Listening…" : "Writing…"}
          </p>
        )}
      </div>
      <InstallCount />
    </StepFrame>
  );
}

/** Above the box: what to press, or why it can't work yet. */
function Hint() {
  const { settings } = useSettings();
  const { pushToTalk } = useShortcuts();
  const { status } = useModel();
  const ready = settings.mode === Mode.ModeOpenAI || status?.state === ModelState.StateReady;
  if (pushToTalk === "")
    return "Voocl has no shortcut yet. You can finish and add one in Settings.";
  if (ready) {
    return (
      <>
        Hold <Keys shortcut={pushToTalk} muted /> and read it out loud, then let go.
      </>
    );
  }
  if (status === undefined) return "\u00a0"; // until the model's status is known
  return (
    <>
      The speech model is still downloading: {megabytes(status.done)} of {megabytes(status.total)}{" "}
      MB. Wait a moment, or finish and try it later.
    </>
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

/** The first dictation since this step opened, once there is one. */
function useFirstDictation() {
  const [since] = useState(() => Date.now());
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
