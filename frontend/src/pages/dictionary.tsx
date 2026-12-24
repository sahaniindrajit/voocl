import { ArrowRightIcon, BookBookmarkIcon } from "@phosphor-icons/react";
import { EmptyState } from "@/components/empty-state";
import { InAndOut } from "@/components/in-and-out";
import { VocabularyPage } from "@/components/vocabulary-page";
import { wordColumns, WordRow } from "@/components/word-row";
import { dictionary, useVocabulary } from "@/hooks/use-vocabulary";
import { heardAs } from "@/lib/vocabulary";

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
      intro="Names and terms Voocl should spell your way"
      labels={{
        first: "written",
        one: "Word",
        many: "words",
        said: "Also heard as",
        written: "Word",
        saidPlaceholder: "e.g. kuber nettis, cooper netties",
        writtenPlaceholder: "e.g. Kubernetes",
        multiline: false,
        required: ["written"],
        requiredHint: "Type a word to add it",
        add: "Add word",
      }}
      none={NoWords}
      note={() => "If Voocl keeps mishearing a word, add what it hears too. Applies in every mode."}
      vocabulary={useVocabulary(dictionary)}
      view={WordRow}
      shows={(entries) => (
        // The first ones that are misheard show what the page is for.
        <InAndOut
          from="Hears"
          pairs={entries
            .filter((e) => e.said !== e.written)
            .flatMap((e) =>
              heardAs(e.said)
                .slice(0, 1)
                .map((from) => ({ from, to: e.written })),
            )
            .slice(0, 3)}
        />
      )}
      headings={
        <div className={`${wordColumns} h-10 border-b border-rule text-sm font-medium text-pencil`}>
          <span>Word</span>
          <span>Also heard as</span>
        </div>
      }
    />
  );
}

/** While the list is empty: what it's for, and how to start. */
function NoWords() {
  return (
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
            <span className="text-right text-base text-pencil">{heard}</span>
            <ArrowRightIcon className="size-4 text-voice" weight="bold" aria-hidden="true" />
            <span className="text-left font-semibold">{word}</span>
          </li>
        ))}
      </ul>
    </EmptyState>
  );
}
