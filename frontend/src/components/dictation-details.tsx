import { Struck } from "@/components/struck";
import type { Dictation } from "@/hooks/use-history";
import { Style } from "@/hooks/use-settings";
import { cost, count, duration } from "@/lib/format";
import { modeNames, styleNames } from "@/lib/names";

/** What was said, how long it took and what it cost. */
export function DictationDetails({ entry }: { entry: Dictation }) {
  const cleaned = entry.cleanupModel !== "";
  const edit = entry.style === Style.StyleEdit;
  return (
    <div className="mt-3 mb-1 rounded-md border border-rule bg-paper px-4 py-3 text-sm text-pencil">
      {entry.raw !== entry.text && (
        <p className="mb-2 whitespace-pre-wrap text-ink select-text">
          <span className="font-semibold">{edit ? "You asked: " : "Before cleanup: "}</span>
          {edit ? entry.raw : <Struck raw={entry.raw} text={entry.text} />}
        </p>
      )}
      <p>
        {count(entry.words, "word")} in {duration(entry.audioSeconds)}
        {entry.app === "" ? "" : `, in ${entry.app}`}, ready {(entry.latencyMs / 1000).toFixed(1)} s
        after you stopped. {modeNames[entry.mode]} mode
        {cleaned && !edit ? `, ${styleNames[entry.style]} style` : ""}. Estimated cost{" "}
        {cost(entry.costUsd)}.
      </p>
      <p className="mt-2 truncate select-text">
        {entry.transcribeModel}
        {cleaned ? `, ${entry.cleanupModel}` : ""}
      </p>
    </div>
  );
}
