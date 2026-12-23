import { Button } from "@/components/ui/button";
import { type Dictation, historyActions } from "@/hooks/use-history";
import { Style } from "@/hooks/use-settings";
import { cost, count, duration } from "@/lib/format";
import { modeNames, styleNames } from "@/lib/names";
import { reportError } from "@/lib/report-error";

/** What was said, how long it took and what it cost. */
export function DictationDetails({ entry }: { entry: Dictation }) {
  const cleaned = entry.cleanupModel !== "";
  const edit = entry.style === Style.StyleEdit;
  return (
    <div className="mt-3 mb-1 space-y-2 rounded-lg bg-wash px-3.5 py-3 text-sm text-pencil">
      {entry.raw !== entry.text && (
        <p className="whitespace-pre-wrap select-text">
          <span className="font-semibold">{edit ? "You asked:" : "Before cleanup:"}</span>{" "}
          {entry.raw}
        </p>
      )}
      <p>
        {count(entry.words, "word")} in {duration(entry.audioSeconds)}
        {entry.app === "" ? "" : `, in ${entry.app}`}, ready {(entry.latencyMs / 1000).toFixed(1)} s
        after you stopped. {modeNames[entry.mode]} mode
        {cleaned && !edit ? `, ${styleNames[entry.style]} style` : ""}. Estimated cost{" "}
        {cost(entry.costUsd)}.
      </p>
      <p className="select-text">
        {entry.transcribeModel}
        {cleaned ? `, ${entry.cleanupModel}` : ""}
      </p>
      <Button
        variant="quiet"
        onClick={() => {
          historyActions.remove(entry.id).catch(reportError);
        }}
      >
        Delete from history
      </Button>
    </div>
  );
}
