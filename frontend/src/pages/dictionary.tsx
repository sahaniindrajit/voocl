import { ArrowRightIcon, BookBookmarkIcon } from "@phosphor-icons/react";
import { EmptyState } from "@/components/empty-state";
import { Strike } from "@/components/struck";
import { VocabularyPage } from "@/components/vocabulary-page";
import { wordColumns, WordRow } from "@/components/word-row";
import { dictionary, useVocabulary } from "@/hooks/use-vocabulary";

/** Words that are often misheard, on the empty page. */
const examples: [string, string][] = [
  ["kuber nettis", "Kubernetes"],
  ["shiv on", "Siobhán"],
  ["next js", "Next.js"],
];

export function DictionaryPage() {
  return (
    <VocabularyPage
      title="Dictionary"
      intro="Names and terms Voocl should spell your way. If it keeps mishearing one, add what it hears too."
      labels={{
        first: "written",
        said: "Also heard as",
        written: "Word",
        saidPlaceholder: "e.g. kuber nettis",
        writtenPlaceholder: "e.g. Kubernetes",
        multiline: false,
        required: ["written"],
        requiredHint: "Type a word to add it",
        add: "Add word",
      }}
      none={() => (
        <EmptyState
          icon={BookBookmarkIcon}
          title="Teach Voocl your words"
          text="Add the names and terms you say often: people, products, projects."
        >
          <ul className="grid gap-2.5 text-lg">
            {examples.map(([heard, word]) => (
              <li
                key={word}
                className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-4"
              >
                <span className="text-right text-base">
                  <Strike note="">{heard}</Strike>
                </span>
                <ArrowRightIcon className="size-4 text-voice" weight="bold" aria-hidden="true" />
                <span className="text-left font-semibold">{word}</span>
              </li>
            ))}
          </ul>
        </EmptyState>
      )}
      note={() => "Applies in every mode, including Local"}
      vocabulary={useVocabulary(dictionary)}
      view={WordRow}
      headings={
        <div className={`${wordColumns} h-10 border-b border-rule text-sm font-medium text-pencil`}>
          <span>Word</span>
          <span>Also heard as</span>
        </div>
      }
    />
  );
}
