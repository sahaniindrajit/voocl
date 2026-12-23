import { VocabularyPage } from "@/components/vocabulary-page";
import { snippets, useVocabulary } from "@/hooks/use-vocabulary";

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
      none="No snippets yet. Add an address, a link or a reply you send often."
      note={(entries) => {
        const said = entries[0]?.said;
        return said === undefined
          ? "Say a snippet’s words anywhere in a dictation, and Voocl inserts its text."
          : `Say “${said}” anywhere in a dictation, and Voocl inserts its text.`;
      }}
      vocabulary={useVocabulary(snippets)}
    />
  );
}
