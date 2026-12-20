import { useState } from "react";
import { LoadError } from "@/components/load-error";
import { Page, Row } from "@/components/page";
import { VocabularyEntry } from "@/components/vocabulary-entry";
import { VocabularyForm, type VocabularyLabels } from "@/components/vocabulary-form";
import type { Entry, useVocabulary } from "@/hooks/use-vocabulary";

const empty: Entry = { id: 0, said: "", written: "" };

type VocabularyPageProps = {
  title: string;
  intro: string;
  labels: VocabularyLabels;
  vocabulary: ReturnType<typeof useVocabulary>;
};

/** A list of what's said, in the margin, and what's written instead. */
export function VocabularyPage({ title, intro, labels, vocabulary }: VocabularyPageProps) {
  const [editing, setEditing] = useState(0);
  const [added, setAdded] = useState(0); // a new key empties the form

  return (
    <Page title={title}>
      <Row>
        <p className="max-w-[30rem] text-pencil">{intro}</p>
      </Row>
      <VocabularyForm
        key={added}
        entry={empty}
        labels={labels}
        focus={added > 0}
        onSave={async (entry) => {
          await vocabulary.save(entry);
          setAdded(added + 1);
        }}
      />
      {vocabulary.error !== undefined && <LoadError message={vocabulary.error} />}
      <ul>
        {vocabulary.entries?.map((entry) => (
          <li key={entry.id}>
            {editing === entry.id ? (
              <VocabularyForm
                entry={entry}
                labels={labels}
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
    </Page>
  );
}
