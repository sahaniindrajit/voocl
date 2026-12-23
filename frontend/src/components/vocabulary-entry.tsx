import { cn } from "cn";
import { Pencil, Trash2 } from "lucide-react";
import { rowActions } from "@/components/dictation-entry";
import { LineBreak } from "@/components/line-break";
import { Button } from "@/components/ui/button";
import { Tooltip } from "@/components/ui/tooltip";
import { line } from "@/components/vocabulary-form";
import type { Entry } from "@/hooks/use-vocabulary";
import { reportError } from "@/lib/report-error";
import { columnOf, saysFirst, type VocabularyLabels } from "@/lib/vocabulary";

type VocabularyEntryProps = {
  entry: Entry;
  labels: VocabularyLabels;
  onEdit: () => void;
  onDelete: () => Promise<void>;
};

/**
 * A line of the dictionary or the snippets, in the list's columns. Snippets:
 * what's said, then what's written, one line each, cut short with an
 * ellipsis and whole on hover. Dictionary: the word, and what it's also heard
 * as, quieter; a word without one leaves that empty.
 */
export function VocabularyEntry({ entry, labels, onEdit, onDelete }: VocabularyEntryProps) {
  const snippet = saysFirst(labels);
  const said = entry.said === "" || (!snippet && entry.said === entry.written) ? "" : entry.said;
  const saidText = (
    <p
      title={snippet ? said : undefined}
      className={cn(
        columnOf(labels, "said"),
        "min-w-0 select-text",
        snippet ? "truncate text-md font-medium" : "text-md break-words text-pencil",
      )}
    >
      {said}
    </p>
  );
  const writtenText = (
    <p
      title={snippet ? entry.written : undefined}
      className={cn(
        columnOf(labels, "written"),
        "min-w-0 select-text",
        snippet ? "truncate text-md text-pencil" : "font-medium break-words",
      )}
    >
      {snippet ? <OneLine text={entry.written} /> : entry.written}
    </p>
  );
  return (
    <div
      className={`${line} group min-h-12 items-center py-2.5 focus-within:bg-row-hover hover:bg-row-hover`}
    >
      {snippet ? (
        <>
          {saidText}
          {writtenText}
        </>
      ) : (
        <>
          {writtenText}
          {saidText}
        </>
      )}
      <div className={`col-start-4 -my-1 flex gap-0.5 ${rowActions}`}>
        <Tooltip label="Edit">
          <Button variant="icon" aria-label={`Edit ${entry.written}`} onClick={onEdit}>
            <Pencil />
          </Button>
        </Tooltip>
        <Tooltip label="Delete">
          <Button
            variant="icon"
            className="enabled:hover:bg-live/10 enabled:hover:text-live"
            aria-label={`Delete ${entry.written}`}
            onClick={() => {
              onDelete().catch(reportError);
            }}
          >
            <Trash2 />
          </Button>
        </Tooltip>
      </div>
    </div>
  );
}

/** A text on one line, its lines apart by a quiet ↵. */
function OneLine({ text }: { text: string }) {
  return text
    .split(/\s*\n\s*/)
    .filter((line) => line !== "")
    .map((line, i) => (
      <span key={`${String(i)}-${line}`}>
        {i > 0 && <LineBreak />}
        {line}
      </span>
    ));
}
