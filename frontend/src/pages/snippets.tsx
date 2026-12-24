import { LightningIcon, PlusIcon } from "@phosphor-icons/react";
import { EmptyState } from "@/components/empty-state";
import { InAndOut } from "@/components/in-and-out";
import { snippetColumns, SnippetRow } from "@/components/snippet-row";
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
      shows={(entries) => (
        <InAndOut
          from="You say"
          pairs={entries.slice(0, 1).map((e) => ({ from: e.said, to: e.written }))}
        />
      )}
      headings={
        <div
          className={`${snippetColumns} h-10 items-center border-b border-rule px-5 text-sm font-medium text-pencil`}
        >
          <span>You say</span>
          <span>Voocl writes</span>
        </div>
      }
    />
  );
}

/** While the list is empty: what it's for, and how to start. */
function NoSnippets({ onAdd }: { onAdd: (said?: string) => void }) {
  return (
    <EmptyState
      icon={LightningIcon}
      title="Say less, write more"
      text="Save a text once, then say its short name in any dictation and Voocl writes it out."
    >
      <p className="mb-3 text-sm font-medium text-pencil">Start with one of these</p>
      <ul className="grid gap-2">
        {ideas.map((said) => (
          <li key={said}>
            <button
              type="button"
              className="group flex h-10 w-full items-center justify-between rounded-md bg-fill px-3.5 font-medium transition-colors hover:bg-fill-hover"
              onClick={() => {
                onAdd(said);
              }}
            >
              “{said}”
              <PlusIcon
                className="size-4 text-pencil transition-colors group-hover:text-ink"
                weight="bold"
                aria-hidden="true"
              />
            </button>
          </li>
        ))}
      </ul>
    </EmptyState>
  );
}
