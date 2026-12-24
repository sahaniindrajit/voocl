import { EntryActions } from "@/components/entry-actions";
import { rowStyle } from "@/components/page";
import { Strike } from "@/components/struck";
import type { Entry } from "@/hooks/use-vocabulary";
import { heardAs } from "@/lib/vocabulary";

/** The columns of the dictionary: the word, what it's heard as and the actions. */
export const wordColumns =
  "grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)_4rem] items-center gap-x-4 px-5";

type WordRowProps = { entry: Entry; onEdit: () => void; onDelete: () => Promise<void> };

/** A word, and what it's also heard as, struck, since the word is written instead. */
export function WordRow({ entry, onEdit, onDelete }: WordRowProps) {
  const heard = entry.said === entry.written ? [] : heardAs(entry.said);
  return (
    <div
      className={`${rowStyle} ${wordColumns} group min-h-13 py-2 transition-colors hover:bg-hover`}
    >
      <p title={entry.written} className="truncate font-semibold select-text">
        {entry.written}
      </p>
      <p className="flex min-w-0 flex-wrap gap-x-4 gap-y-1 text-md select-text">
        {heard.length === 0 ? (
          <span role="img" aria-label="none" className="text-pencil opacity-60">
            —
          </span>
        ) : (
          heard.map((name) => (
            <span key={name} className="max-w-full truncate">
              <Strike note="">{name}</Strike>
            </span>
          ))
        )}
      </p>
      <EntryActions
        name={entry.written}
        onEdit={onEdit}
        onDelete={onDelete}
        className="-mr-2 justify-end"
      />
    </div>
  );
}
