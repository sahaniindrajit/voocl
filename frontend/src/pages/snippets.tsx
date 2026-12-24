import { LightningIcon, PlusIcon } from "@phosphor-icons/react";
import { EmptyState } from "@/components/empty-state";
import { SnippetCard } from "@/components/snippet-card";
import { VocabularyPage } from "@/components/vocabulary-page";
import { snippets, useVocabulary } from "@/hooks/use-vocabulary";

/** What people often say as a snippet, to start with. */
const ideas = ["my email", "my address", "calendar link", "sign off"];

export function SnippetsPage() {
  return (
    <VocabularyPage
      title="Snippets"
      intro="Say a few words, get a longer text. Good for addresses, links and replies you send often."
      labels={{
        first: "said",
        said: "You say",
        written: "Voocl inserts",
        saidPlaceholder: "e.g. my address",
        writtenPlaceholder: "The text to insert",
        multiline: true,
        required: ["said", "written"],
        requiredHint: "Type what you say and the text",
        add: "Add snippet",
      }}
      none={(add) => (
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
                  className="group flex h-11 w-full items-center justify-between rounded-md border border-tint-line bg-paper px-4 font-medium transition-colors hover:border-leaf"
                  onClick={() => {
                    add(said);
                  }}
                >
                  “{said}”
                  <PlusIcon
                    className="size-4 text-pencil transition-colors group-hover:text-leaf"
                    weight="bold"
                    aria-hidden="true"
                  />
                </button>
              </li>
            ))}
          </ul>
        </EmptyState>
      )}
      note={(entries) => {
        const said = entries[0]?.said;
        return said === undefined
          ? "Say a snippet’s words anywhere in a dictation, and Voocl inserts its text"
          : `Say “${said}” anywhere in a dictation, and Voocl inserts its text`;
      }}
      vocabulary={useVocabulary(snippets)}
      view={SnippetCard}
    />
  );
}
