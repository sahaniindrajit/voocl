import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ModelState, useModel } from "@/hooks/use-model";
import { Mode, useSettings } from "@/hooks/use-settings";
import { megabytes } from "@/lib/format";
import { keys } from "@/lib/shortcuts";

/** The last step of the setup: a first dictation. */
export function TryIt({ onFinish }: { onFinish: () => void }) {
  const { settings } = useSettings();
  const { status } = useModel();
  const [text, setText] = useState("");
  const waiting =
    settings.mode !== Mode.ModeOpenAI &&
    status !== undefined &&
    status.state !== ModelState.StateReady;

  return (
    <>
      <p className="pt-1.5">
        {waiting
          ? `The speech model is still downloading: ${megabytes(status.done)} of ${megabytes(status.total)} MB. Wait a moment, or finish and try it later.`
          : `Hold ${keys(settings.shortcuts.pushToTalk)} and say something.`}
      </p>
      <textarea
        autoFocus
        rows={4}
        aria-label="Your first dictation"
        value={text}
        onChange={(e) => {
          setText(e.target.value);
        }}
        className="mt-3 block w-full resize-none rounded-md border border-line bg-transparent p-3 select-text focus:border-leaf focus:outline-none"
      />
      <p className="mt-5 flex items-center gap-4">
        <Button onClick={onFinish}>Finish</Button>
        <span className="text-sm text-pencil">
          {text === ""
            ? "Voocl keeps running next to the clock."
            : "That’s it. Voocl keeps running next to the clock."}
        </span>
      </p>
    </>
  );
}
