import { Trash2 } from "lucide-react";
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
    <div className="mt-3 mb-1 rounded-md bg-wash px-4 py-3 text-sm text-pencil">
      {entry.raw !== entry.text && (
        <p className="mb-2 whitespace-pre-wrap text-ink select-text">
          <span className="font-semibold">{edit ? "You asked: " : "Before cleanup: "}</span>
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
      <div className="mt-2 flex items-center justify-between gap-4">
        <p className="min-w-0 truncate select-text">
          {entry.transcribeModel}
          {cleaned ? `, ${entry.cleanupModel}` : ""}
        </p>
        <Button
          variant="ghost"
          className="-mr-2 enabled:hover:bg-live/10 enabled:hover:text-live"
          onClick={() => {
            historyActions.remove(entry.id).catch(reportError);
          }}
        >
          <Trash2 />
          Delete from history
        </Button>
      </div>
    </div>
  );
}
