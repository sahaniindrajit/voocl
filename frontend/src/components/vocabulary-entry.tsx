import { Row } from "@/components/page";
import { Button } from "@/components/ui/button";
import type { Entry } from "@/hooks/use-vocabulary";
import { reportError } from "@/lib/report-error";

type VocabularyEntryProps = { entry: Entry; onEdit: () => void; onDelete: () => Promise<void> };

/** A line of the dictionary or the snippets. */
export function VocabularyEntry({ entry, onEdit, onDelete }: VocabularyEntryProps) {
  return (
    <div className="group">
      <Row
        className="py-1.5"
        margin={<p className="break-words text-pencil">{entry.said || entry.written}</p>}
      >
        <div className="flex items-baseline justify-between gap-4">
          <p className="line-clamp-3 min-w-0 break-words whitespace-pre-wrap select-text">
            {entry.written}
          </p>
          <div className="flex shrink-0 gap-3 opacity-0 group-focus-within:opacity-100 group-hover:opacity-100">
            <Button variant="quiet" aria-label={`Edit ${entry.written}`} onClick={onEdit}>
              Edit
            </Button>
            <Button
              variant="quiet"
              aria-label={`Delete ${entry.written}`}
              onClick={() => {
                onDelete().catch(reportError);
              }}
            >
              Delete
            </Button>
          </div>
        </div>
      </Row>
    </div>
  );
}
