import { cn } from "cn";
import { Pencil, Trash2 } from "lucide-react";
import { rowActions } from "@/components/dictation-entry";
import { Button } from "@/components/ui/button";
import { Tooltip } from "@/components/ui/tooltip";
import { Arrow, line } from "@/components/vocabulary-form";
import type { Entry } from "@/hooks/use-vocabulary";
import { reportError } from "@/lib/report-error";
import { columnOf, hasArrow, type VocabularyLabels } from "@/lib/vocabulary";

type VocabularyEntryProps = {
  entry: Entry;
  labels: VocabularyLabels;
  onEdit: () => void;
  onDelete: () => Promise<void>;
};

/**
 * A line of the dictionary or the snippets, in the list's columns. Snippets:
 * what's said, an arrow and what's written. Dictionary: the word, and what
 * it's also heard as, quieter; a word without one leaves that empty.
 */
export function VocabularyEntry({ entry, labels, onEdit, onDelete }: VocabularyEntryProps) {
  const arrow = hasArrow(labels);
  const said =
    entry.said === "" || (!arrow && entry.said === entry.written)
      ? ""
      : labels.quoted
        ? `“${entry.said}”`
        : entry.said;
  const saidText = (
    <p
      className={cn(
        columnOf(labels, "said"),
        "min-w-0 break-words select-text",
        arrow ? "font-medium" : "text-sm text-pencil",
      )}
    >
      {said}
    </p>
  );
  const writtenText = (
    <p
      className={cn(
        columnOf(labels, "written"),
        "line-clamp-2 min-w-0 break-words whitespace-pre-wrap select-text",
        arrow ? "" : "font-medium",
      )}
    >
      {entry.written}
    </p>
  );
  return (
    <div className={`${line} group items-baseline py-3 hover:bg-row-hover`}>
      {arrow ? (
        <>
          {saidText}
          <Arrow className="translate-y-0.5" />
          {writtenText}
        </>
      ) : (
        <>
          {writtenText}
          {saidText}
        </>
      )}
      <div className={`col-start-5 -my-1.5 self-center ${rowActions}`}>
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
