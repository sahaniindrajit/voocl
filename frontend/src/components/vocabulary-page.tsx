import { Plus } from "lucide-react";
import { useId, useState } from "react";
import { LoadError } from "@/components/load-error";
import { Page } from "@/components/page";
import { Button } from "@/components/ui/button";
import { VocabularyEntry } from "@/components/vocabulary-entry";
import { columns, line, VocabularyForm } from "@/components/vocabulary-form";
import type { Entry, useVocabulary } from "@/hooks/use-vocabulary";
import { columnOf, fieldsOf, type VocabularyLabels } from "@/lib/vocabulary";

const empty: Entry = { id: 0, said: "", written: "" };

type VocabularyPageProps = {
  title: string;
  intro: string;
  labels: VocabularyLabels;
  /** Said when the list is empty. */
  none: string;
  /** One muted line under the list on how it works, given its lines. */
  note: (entries: Entry[]) => string;
  vocabulary: ReturnType<typeof useVocabulary>;
};

/**
 * A list of what's said and what's written instead. The button next to the
 * title opens a form on top of the list and hides while it's open; Esc or
 * Cancel closes it.
 */
export function VocabularyPage({
  title,
  intro,
  labels,
  none,
  note,
  vocabulary,
}: VocabularyPageProps) {
  const [editing, setEditing] = useState(0);
  const [adding, setAdding] = useState(false);
  const [added, setAdded] = useState(0); // a new key empties the form
  const id = useId();
  const columnIds = { said: `${id}-said`, written: `${id}-written` };
  const entries = vocabulary.entries;

  return (
    <Page
      title={
        <span className="flex items-center gap-2.5">
          {title}
          {entries !== undefined && entries.length > 0 && (
            <span className="inline-flex h-5 items-center rounded-full bg-badge px-2 text-xs font-medium text-ink/80 tabular-nums">
              {entries.length}
            </span>
          )}
        </span>
      }
      intro={intro}
      tools={
        // While the form is open, its own button adds: this one steps aside.
        <Button
          variant="outline"
          aria-expanded={adding}
          className={adding ? "invisible" : ""}
          aria-hidden={adding || undefined}
          inert={adding}
          onClick={() => {
            setAdding(true);
            setEditing(0);
          }}
        >
          <Plus />
          {labels.add}
        </Button>
      }
    >
      {vocabulary.error !== undefined && <LoadError message={vocabulary.error} />}
      <section
        aria-label={title}
        className={`${columns} rounded-lg border border-outline bg-paper shadow-card`}
      >
        <div
          className={`${line} h-9 items-center rounded-t-[11px] border-b border-rule bg-ink/[0.02] text-xs font-medium text-pencil`}
        >
          {fieldsOf(labels).map((field) => (
            <span key={field} id={columnIds[field]} className={columnOf(labels, field)}>
              {labels[field]}
            </span>
          ))}
        </div>
        {adding && (
          <VocabularyForm
            key={added}
            entry={empty}
            labels={labels}
            columnIds={columnIds}
            onSave={async (entry) => {
              await vocabulary.save(entry);
              setAdded(added + 1);
            }}
            onCancel={() => {
              setAdding(false);
            }}
          />
        )}
        {entries?.length === 0 && !adding && (
          <p className="col-span-full px-5 py-8 text-center text-pencil">{none}</p>
        )}
        {entries !== undefined && entries.length > 0 && (
          <ul className={`${line} ${adding ? "border-t border-rule" : ""}`}>
            {entries.map((entry) => (
              <li
                key={entry.id}
                className={`${line} border-rule not-first:border-t last:overflow-hidden last:rounded-b-[11px]`}
              >
                {editing === entry.id ? (
                  <VocabularyForm
                    entry={entry}
                    labels={labels}
                    columnIds={columnIds}
                    onSave={async (changed) => {
                      await vocabulary.save(changed);
                      setEditing(0);
                    }}
                    onCancel={() => {
                      setEditing(0);
                    }}
                  />
                ) : (
                  <VocabularyEntry
                    entry={entry}
                    labels={labels}
                    onEdit={() => {
                      setEditing(entry.id);
                      setAdding(false);
                    }}
                    onDelete={() => vocabulary.remove(entry.id)}
                  />
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
      {entries !== undefined && <p className="mt-3 text-sm text-pencil">{note(entries)}</p>}
    </Page>
  );
}
