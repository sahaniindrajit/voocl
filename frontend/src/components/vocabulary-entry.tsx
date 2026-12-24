import { cn } from "cn";
import { Pencil, Trash2 } from "lucide-react";
import { LineBreak } from "@/components/line-break";
import { ActionPill, pillButton } from "@/components/row-actions";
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
 * A line of the dictionary or the snippets, in the list's columns, cut short
 * with an ellipsis and whole on hover: on one line, but a snippet's text on
 * up to two. Snippets: what's said, then what's written. Dictionary: the word, and what it's also heard as,
 * quieter; a word without one shows a dash.
 */
export function VocabularyEntry({ entry, labels, onEdit, onDelete }: VocabularyEntryProps) {
  const snippet = saysFirst(labels);
  // The second column runs on over the actions' column: at rest the text has the whole width.
  const columnFor = (field: "said" | "written") => {
    const column = columnOf(labels, field);
    return column === "col-start-3" ? "col-start-3 col-end-5" : column;
  };
  const said = entry.said === "" || (!snippet && entry.said === entry.written) ? "" : entry.said;
  const saidText = (
    <p
      title={said === "" ? undefined : said}
      className={cn(
        columnFor("said"),
        "min-w-0 truncate text-md select-text",
        snippet ? "font-medium" : "text-pencil",
      )}
    >
      {said === "" ? (
        <span role="img" aria-label="none" className="opacity-40">
          —
        </span>
      ) : (
        said
      )}
    </p>
  );
  // A snippet's text takes up to two lines, its breaks as return arrows; all of it on hover.
  const writtenText = (
    <p
      title={entry.written}
      className={cn(
        columnFor("written"),
        "min-w-0 select-text",
        snippet ? "line-clamp-2 text-md break-words text-pencil" : "truncate font-medium",
      )}
    >
      {snippet ? <OneLine text={entry.written} /> : entry.written}
    </p>
  );
  return (
    <div
      className={`${line} group relative min-h-12 items-center py-2.5 focus-within:bg-row-hover hover:bg-row-hover has-[[data-state=open]]:bg-row-hover`}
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
      {/* Over the right edge of the line, ending where the actions' column does. */}
      <ActionPill className="pr-5">
        <Tooltip label="Edit">
          <Button
            variant="icon"
            className={pillButton}
            aria-label={`Edit ${entry.written}`}
            onClick={onEdit}
          >
            <Pencil />
          </Button>
        </Tooltip>
        <Tooltip label="Delete">
          <Button
            variant="icon"
            className={`${pillButton} enabled:hover:bg-live/10 enabled:hover:text-live`}
            aria-label={`Delete ${entry.written}`}
            onClick={() => {
              onDelete().catch(reportError);
            }}
          >
            <Trash2 />
          </Button>
        </Tooltip>
      </ActionPill>
    </div>
  );
}

/** A text on one line, its lines apart by a small return arrow. */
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
