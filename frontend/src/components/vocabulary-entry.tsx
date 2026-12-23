import { Pencil, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Entry } from "@/hooks/use-vocabulary";
import { reportError } from "@/lib/report-error";

type VocabularyEntryProps = { entry: Entry; onEdit: () => void; onDelete: () => Promise<void> };

/** A line of the dictionary or the snippets. */
export function VocabularyEntry({ entry, onEdit, onDelete }: VocabularyEntryProps) {
  return (
    <div className="group grid grid-cols-[12rem_minmax(0,1fr)_auto] items-start gap-x-6 px-5 py-3 transition-colors hover:bg-wash/60">
      <p className="pt-0.5 break-words text-pencil">{entry.said || entry.written}</p>
      <p className="line-clamp-3 min-w-0 pt-0.5 break-words whitespace-pre-wrap select-text">
        {entry.written}
      </p>
      <div className="-my-0.5 flex shrink-0 gap-0.5 opacity-0 group-focus-within:opacity-100 group-hover:opacity-100">
        <Button variant="icon" aria-label={`Edit ${entry.written}`} title="Edit" onClick={onEdit}>
          <Pencil />
        </Button>
        <Button
          variant="icon"
          aria-label={`Delete ${entry.written}`}
          title="Delete"
          className="hover:text-live"
          onClick={() => {
            onDelete().catch(reportError);
          }}
        >
          <Trash2 />
        </Button>
      </div>
    </div>
  );
}
