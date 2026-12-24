import { PlusIcon } from "@phosphor-icons/react";
import { list } from "@/components/page";
import { snippetColumns, SnippetRow } from "@/components/snippet-row";
import { Button } from "@/components/ui/button";
import { VocabularyPage } from "@/components/vocabulary-page";
import { snippets, useVocabulary } from "@/hooks/use-vocabulary";

/** What people often say as a snippet, to start with. */
const ideas = ["my email", "my address", "calendar link", "sign off"];

export function SnippetsPage() {
  return (
    <VocabularyPage
      title="Snippets"
      intro="Say a few words anywhere in a dictation, get a longer text"
      labels={{
        first: "said",
        one: "Snippet",
        many: "snippets",
        said: "You say",
        written: "Voocl writes",
        saidPlaceholder: "e.g. my address",
        writtenPlaceholder: "The text to write",
        multiline: true,
        required: ["said", "written"],
        requiredHint: "Type what you say and the text",
        add: "Add snippet",
      }}
      none={NoSnippets}
      vocabulary={useVocabulary(snippets)}
      view={SnippetRow}
      headings={<Headings />}
    />
  );
}

/** While the list is empty: what a line looks like, and ways to start. */
function NoSnippets({ onAdd }: { onAdd: (said?: string) => void }) {
  return (
    <>
      <Headings />
      <div className={list}>
        <p className={`${snippetColumns} min-h-11 items-center text-pencil`}>
          <span>“my email”</span>
          <span className="flex items-baseline gap-3">
            hello@example.com <span className="text-sm">Example</span>
          </span>
        </p>
      </div>
      <div className="border-t border-rule pt-7">
        <h2 className="mb-3 text-heading font-semibold">Start with one of these</h2>
        <ul className="flex flex-wrap gap-2">
          {ideas.map((said) => (
            <li key={said}>
              <Button
                variant="secondary"
                onClick={() => {
                  onAdd(said);
                }}
              >
                <PlusIcon weight="bold" aria-hidden="true" />“{said}”
              </Button>
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}

function Headings() {
  return (
    <div className={`${snippetColumns} h-9 items-center text-sm font-medium text-pencil`}>
      <span>You say</span>
      <span>Voocl writes</span>
    </div>
  );
}
