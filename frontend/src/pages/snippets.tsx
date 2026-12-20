import { VocabularyPage } from "@/components/vocabulary-page";
import { snippets, useVocabulary } from "@/hooks/use-vocabulary";

export function SnippetsPage() {
  return (
    <VocabularyPage
      title="Snippets"
      intro="Say a few words, get a longer text. Good for addresses, links and replies you send often."
      labels={{
        said: "When you say",
        saidPlaceholder: "When you say",
        written: "Voocl writes",
        writtenPlaceholder: "Voocl writes",
        multiline: true,
        add: "Add snippet",
      }}
      vocabulary={useVocabulary(snippets)}
    />
  );
}
