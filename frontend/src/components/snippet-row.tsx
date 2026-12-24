import { EntryActions } from "@/components/entry-actions";
import type { Entry } from "@/hooks/use-vocabulary";

/** The columns of the snippets: what's said, the text and the actions. */
export const snippetColumns = "grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)_4rem] gap-x-4";

type SnippetRowProps = { entry: Entry; onEdit: () => void; onDelete: () => Promise<void> };

/** A snippet: what's said, as a quote, and next to it the text, up to three lines of it. */
export function SnippetRow({ entry, onEdit, onDelete }: SnippetRowProps) {
  return (
    <div className={`${snippetColumns} group min-h-12 items-baseline px-5 py-3`}>
      <p title={entry.said} className="truncate text-base font-medium select-text">
        “{entry.said}”
      </p>
      <p
        title={entry.written}
        className="line-clamp-3 text-base break-words whitespace-pre-line text-pencil select-text"
      >
        {entry.written}
      </p>
      <EntryActions
        id={entry.id}
        name={entry.said}
        onEdit={onEdit}
        onDelete={onDelete}
        className="-my-2 -mr-2 justify-end self-start"
      />
    </div>
  );
}
