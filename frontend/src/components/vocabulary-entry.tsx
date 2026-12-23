import { ArrowRight, Pencil, Trash2 } from "lucide-react";
import { columns } from "@/components/vocabulary-form";
import { Button } from "@/components/ui/button";
import type { Entry } from "@/hooks/use-vocabulary";
import { reportError } from "@/lib/report-error";

type VocabularyEntryProps = { entry: Entry; onEdit: () => void; onDelete: () => Promise<void> };

/** A line of the dictionary or the snippets. A word spelled as it sounds shows once. */
export function VocabularyEntry({ entry, onEdit, onDelete }: VocabularyEntryProps) {
  const same = entry.said === "" || entry.said === entry.written;
  return (
    <div className={`${columns} group items-baseline py-2.5 pr-3 pl-4 hover:bg-wash/70`}>
      {same ? (
        <p className="col-span-3 px-[13px] break-words select-text">{entry.written}</p>
      ) : (
        <>
          <p className="px-[13px] break-words text-pencil select-text">{entry.said}</p>
          <ArrowRight
            className="size-4 translate-y-0.5 justify-self-center text-pencil"
            aria-label="becomes"
          />
          <p className="line-clamp-3 min-w-0 px-[13px] break-words whitespace-pre-wrap select-text">
            {entry.written}
          </p>
        </>
      )}
      <div className="-my-1 flex shrink-0 self-start opacity-40 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100">
        <Button variant="icon" aria-label={`Edit ${entry.written}`} title="Edit" onClick={onEdit}>
          <Pencil />
        </Button>
        <Button
          variant="icon"
          aria-label={`Delete ${entry.written}`}
          title="Delete"
          className="hover:bg-live/10 hover:text-live"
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
