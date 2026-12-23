import { Check, RefreshCw } from "lucide-react";
import { useState } from "react";
import { Keys } from "@/components/keys";
import { Button } from "@/components/ui/button";
import { useCountsInstalls } from "@/hooks/use-counts-installs";
import { useHistory } from "@/hooks/use-history";
import { ModelState, useModel } from "@/hooks/use-model";
import { SessionState, useSessionState } from "@/hooks/use-session-state";
import { Mode, useSettings } from "@/hooks/use-settings";
import { useShortcuts } from "@/hooks/use-shortcuts";
import { count, megabytes } from "@/lib/format";
import { reportError } from "@/lib/report-error";

/** Things to say, each showing something Voocl does. */
const ideas = [
  {
    say: "Um, can we move the call to Tuesday, no wait, Thursday?",
    shows: "Filler words and slips disappear.",
  },
  {
    say: "Remind me to send the report on Friday and to book a table for four.",
    shows: "Punctuation comes without saying it.",
  },
  {
    say: "Hey Sam, thanks for your help today. The new design looks great.",
    shows: "A whole message, ready to send.",
  },
];

/** The last step of the setup: a first dictation into a text box. */
export function TryIt({ onFinish }: { onFinish: () => void }) {
  const { settings, update } = useSettings();
  const { pushToTalk } = useShortcuts();
  const countsInstalls = useCountsInstalls();
  const { status } = useModel();
  const state = useSessionState();
  const [text, setText] = useState("");
  const [idea, setIdea] = useState(0);
  const first = useFirstDictation();
  const ready = settings.mode === Mode.ModeOpenAI || status?.state === ModelState.StateReady;
  const listening = state === SessionState.StateRecording;
  const writing = !listening && state !== SessionState.StateIdle;
  const shown = ideas[idea % ideas.length] ?? ideas[0];

  let hint = <>{"\u00a0"}</>; // until the model's status is known
  if (pushToTalk === "") {
    hint = <>Voocl has no shortcut yet. You can finish and add one in Settings.</>;
  } else if (ready) {
    hint = (
      <>
        Hold <Keys shortcut={pushToTalk} /> and read it out loud, then let go.
      </>
    );
  } else if (status !== undefined) {
    hint = (
      <>
        The speech model is still downloading: {megabytes(status.done)} of {megabytes(status.total)}{" "}
        MB. Wait a moment, or finish and try it later.
      </>
    );
  }

  return (
    <div>
      <figure className="rounded-lg bg-wash px-5 pt-4 pb-3">
        <figcaption className="flex items-center justify-between text-sm text-pencil">
          Read this aloud
          <Button
            variant="ghost"
            className="-mr-2"
            onClick={() => {
              setIdea(idea + 1);
            }}
          >
            <RefreshCw />
            Try another
          </Button>
        </figcaption>
        <blockquote className="mt-1 text-lg font-semibold tracking-[-0.01em]">
          “{shown?.say}”
        </blockquote>
        <p className="mt-1 text-sm text-pencil">{shown?.shows}</p>
      </figure>
      <p aria-live="polite" className="mt-5 mb-2 text-sm text-pencil">
        {hint}
      </p>
      <div
        className={`relative rounded-lg border bg-paper transition-[border-color,box-shadow] focus-within:border-leaf/70 focus-within:ring-1 focus-within:ring-leaf/40 ${listening ? "border-live/70" : "border-control"}`}
      >
        <textarea
          autoFocus
          rows={3}
          aria-label="Your first dictation"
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
              className={`size-2 rounded-full ${listening ? "animate-pulse bg-live" : "animate-pulse bg-leaf"}`}
            />
            {listening ? "Listening…" : "Writing…"}
          </p>
        )}
      </div>
      <div className="mt-8 flex min-h-11 items-center gap-4">
        {first === undefined ? (
          <>
            <Button variant="ghost" className="h-9 text-base" onClick={onFinish}>
              Skip for now
            </Button>
            <span className="text-sm text-pencil">Voocl keeps running next to the clock.</span>
          </>
        ) : (
          <>
            <Button size="lg" onClick={onFinish}>
              Start using Voocl
            </Button>
            <p className="flex animate-pop items-center gap-2 text-sm font-medium text-ok">
              <span className="grid size-5 place-items-center rounded-full bg-ok text-paper">
                <Check className="size-3.5" strokeWidth={3} aria-hidden="true" />
              </span>
              {count(first.words, "word")} in {(first.latencyMs / 1000).toFixed(1)} s
            </p>
          </>
        )}
      </div>
      {countsInstalls && settings.telemetry && (
        <p className="mt-8 max-w-[60ch] text-sm text-pencil">
          Once a day, Voocl tells its makers that it’s in use: a random ID, its version and your
          operating system. Nothing else.{" "}
          <Button
            variant="ghost"
            className="-my-1 h-7 px-1.5 text-ink"
            onClick={() => {
              update({ telemetry: false }).catch(reportError);
            }}
          >
            Switch off
          </Button>
        </p>
      )}
    </div>
  );
}

/** The first dictation since this step opened, once there is one. */
function useFirstDictation() {
  const [since] = useState(() => Date.now());
  const { entries } = useHistory("");
  return entries?.findLast((entry) => entry.createdAt >= since);
}
