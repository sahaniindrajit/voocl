import { VocabularyPage } from "@/components/vocabulary-page";
import { snippets, useVocabulary } from "@/hooks/use-vocabulary";

export function SnippetsPage() {
  return (
    <VocabularyPage
      title="Snippets"
      intro="Say a few words, get a longer text. Good for addresses, links and replies you send often."
      labels={{
        said: "You say",
        written: "Voocl inserts",
        saidPlaceholder: "Such as “my address”",
        writtenPlaceholder: "The text to insert",
        multiline: true,
        writtenFirst: false,
        required: ["said", "written"],
        requiredHint: "Type what you say and the text to insert first.",
        add: "Add snippet",
      }}
      none="No snippets yet."
      vocabulary={useVocabulary(snippets)}
    />
  );
}
