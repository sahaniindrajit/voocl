import { list, rowStyle } from "@/components/page";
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
      note={(words) =>
        words.length === 0
          ? "These are examples. Add the people, products and projects you talk about."
          : "If Voocl keeps mishearing a word, add what it hears too. Applies in every mode."
      }
      vocabulary={useVocabulary(dictionary)}
      view={WordRow}
      headings={<Headings />}
    />
  );
}

/** While the list is empty: what lines look like, with words that are often misheard. */
function NoWords() {
  return (
    <>
      <Headings />
      <ul className={list}>
        {examples.map(([heard, word]) => (
          <li key={word} className={`${rowStyle} ${wordColumns} min-h-11 text-pencil`}>
            <span>{word}</span>
            <span>{heard}</span>
          </li>
        ))}
      </ul>
    </>
  );
}

function Headings() {
  return (
    <div className={`${wordColumns} h-9 text-sm font-medium text-pencil`}>
      <span>Word</span>
      <span>Also heard as</span>
    </div>
  );
}
