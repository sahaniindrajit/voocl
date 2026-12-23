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
        saidPlaceholder: "Such as “my address”",
        writtenPlaceholder: "The text to insert",
        multiline: true,
        quoted: true,
        required: ["said", "written"],
        requiredHint: "Type what you say and the text to insert first",
        add: "Add snippet",
      }}
      none="No snippets yet. Add an address, a link or a reply you send often."
      vocabulary={useVocabulary(snippets)}
    />
  );
}
