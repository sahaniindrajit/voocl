import { EntryActions } from "@/components/entry-actions";
import type { Entry } from "@/hooks/use-vocabulary";
import { heardAs } from "@/lib/vocabulary";

/** The columns of the dictionary: the word, what it's heard as and the actions. */
export const wordColumns =
  "grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_4rem] items-center gap-x-4 px-5";

type WordRowProps = { entry: Entry; onEdit: () => void; onDelete: () => Promise<void> };

/** A word, and what it's also heard as. */
export function WordRow({ entry, onEdit, onDelete }: WordRowProps) {
  const heard = entry.said === entry.written ? [] : heardAs(entry.said);
  return (
    <div className={`${wordColumns} group min-h-13 py-2 transition-colors hover:bg-hover`}>
      <p
        title={entry.written}
        className="line-clamp-2 text-heading font-semibold break-words select-text"
      >
        {entry.written}
      </p>
      <p className="text-base break-words text-pencil select-text">
        {heard.length === 0 ? (
          <span role="img" aria-label="none">
            —
          </span>
        ) : (
          <>
            <span className="sr-only">also heard as </span>
            {heard.join(", ")}
          </>
        )}
      </p>
      <EntryActions
        id={entry.id}
        name={entry.written}
        onEdit={onEdit}
        onDelete={onDelete}
        className="-mr-2 justify-end"
      />
    </div>
  );
}
