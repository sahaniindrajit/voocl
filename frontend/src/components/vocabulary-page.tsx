import { useId, useState } from "react";
import { LoadError } from "@/components/load-error";
import { Page, rowStyle } from "@/components/page";
import { VocabularyEntry } from "@/components/vocabulary-entry";
import { columns, VocabularyForm, type VocabularyLabels } from "@/components/vocabulary-form";
import type { Entry, useVocabulary } from "@/hooks/use-vocabulary";

const empty: Entry = { id: 0, said: "", written: "" };

type VocabularyPageProps = {
  title: string;
  intro: string;
  labels: VocabularyLabels;
  /** Said when the list is empty. */
  none: string;
  vocabulary: ReturnType<typeof useVocabulary>;
};

/** A list of what's said and what's written instead, with a form to add a line on top. */
export function VocabularyPage({ title, intro, labels, none, vocabulary }: VocabularyPageProps) {
  const [editing, setEditing] = useState(0);
  const [added, setAdded] = useState(0); // a new key empties the form
  const id = useId();
  const columnIds = { said: `${id}-said`, written: `${id}-written` };
  const entries = vocabulary.entries;

  return (
    <Page
      title={
        <span className="flex items-baseline gap-2.5">
          {title}
          {entries !== undefined && entries.length > 0 && (
            <span className="text-lg font-normal text-pencil tabular-nums">{entries.length}</span>
          )}
        </span>
      }
      intro={intro}
    >
      {vocabulary.error !== undefined && <LoadError message={vocabulary.error} />}
      <section aria-label={title} className="rounded-lg border border-rule">
        <div
          className={`${columns} border-b border-rule pt-2.5 pr-3 pb-2 pl-4 text-sm font-semibold text-pencil [&>span]:px-[13px]`}
        >
          <span id={columnIds.said}>{labels.said}</span>
          <span />
          <span id={columnIds.written}>{labels.written}</span>
        </div>
        <VocabularyForm
          key={added}
          entry={empty}
          labels={labels}
          columnIds={columnIds}
          focus={added > 0}
          onSave={async (entry) => {
            await vocabulary.save(entry);
            setAdded(added + 1);
          }}
        />
        {entries?.length === 0 && (
          <p className={`${rowStyle} px-5 py-6 text-center text-pencil`}>{none}</p>
        )}
        {entries !== undefined && entries.length > 0 && (
          <ul className="border-t border-rule">
            {entries.map((entry) => (
              <li key={entry.id} className={rowStyle}>
                {editing === entry.id ? (
                  <VocabularyForm
                    entry={entry}
                    labels={labels}
                    columnIds={columnIds}
                    focus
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
                    onEdit={() => {
                      setEditing(entry.id);
                    }}
                    onDelete={() => vocabulary.remove(entry.id)}
                  />
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </Page>
  );
}
