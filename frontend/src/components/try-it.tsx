import { Check } from "lucide-react";
import { useState } from "react";
import { Keys } from "@/components/keys";
import { useCountsInstalls } from "@/hooks/use-counts-installs";
import { ModelState, useModel } from "@/hooks/use-model";
import { SessionState, useSessionState } from "@/hooks/use-session-state";
import { Mode, useSettings } from "@/hooks/use-settings";
import { useShortcuts } from "@/hooks/use-shortcuts";
import { megabytes } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { reportError } from "@/lib/report-error";

/** Things to say, each showing something Voocl does. */
const ideas = [
  {
    say: "Um, can we move the call to Tuesday, no wait, Thursday?",
    shows: "Filler words and slips disappear",
  },
  {
    say: "Remind me to send the report on Friday and to book a table for four.",
    shows: "Punctuation, without saying it",
  },
  {
    say: "Hey Sam, thanks for your help today. The new design looks great.",
    shows: "A whole message, ready to send",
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
  const ready = settings.mode === Mode.ModeOpenAI || status?.state === ModelState.StateReady;
  const listening = state === SessionState.StateRecording;
  const writing = !listening && state !== SessionState.StateIdle;

  let hint = <>{"\u00a0"}</>; // until the model's status is known
  if (pushToTalk === "") {
    hint = <>Voocl has no shortcut yet. You can finish and add one in Settings.</>;
  } else if (listening) {
    hint = <>Listening… let go when you’re done.</>;
  } else if (writing) {
    hint = <>Writing…</>;
  } else if (ready) {
    hint = (
      <>
        Click into the box, hold <Keys shortcut={pushToTalk} /> and read one of these out loud.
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
      <ul className="mb-5 grid gap-2">
        {ideas.map(({ say, shows }) => (
          <li key={say} className="rounded-xl border border-rule px-4 py-3">
            <p className="font-medium">“{say}”</p>
            <p className="mt-0.5 text-sm text-pencil">{shows}</p>
          </li>
        ))}
      </ul>
      <p aria-live="polite" className="mb-2 text-sm text-pencil">
        {hint}
      </p>
      <div
        className={`rounded-xl border bg-paper transition-colors focus-within:border-leaf focus-within:ring-3 focus-within:ring-leaf/20 ${listening ? "border-live/70" : "border-line"}`}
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
          className="block w-full resize-none bg-transparent px-4 py-3 text-base outline-none select-text placeholder:text-pencil/70"
        />
      </div>
      <div className="mt-6 flex items-center gap-4">
        <Button onClick={onFinish}>Finish</Button>
        <span className="flex items-center gap-1.5 text-sm text-pencil">
          {text !== "" && <Check className="size-4 text-leaf" aria-hidden="true" />}
          {text === ""
            ? "Voocl keeps running next to the clock."
            : "That’s it. Voocl keeps running next to the clock."}
        </span>
      </div>
      {countsInstalls && settings.telemetry && (
        <p className="mt-6 text-sm text-pencil">
          Once a day, Voocl tells its makers that it’s in use: a random ID, its version and your
          operating system. Nothing else.{" "}
          <Button
            variant="quiet"
            className="h-auto text-sm"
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
