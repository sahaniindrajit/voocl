import { VocabularyPage } from "@/components/vocabulary-page";
import { dictionary, useVocabulary } from "@/hooks/use-vocabulary";

export function DictionaryPage() {
  return (
    <VocabularyPage
      title="Dictionary"
      intro="Names and terms Voocl should spell your way. If it keeps mishearing one, add what it hears too."
      labels={{
        said: "Voocl hears",
        written: "Voocl writes",
        saidPlaceholder: "Optional",
        writtenPlaceholder: "Word or name",
        multiline: false,
        add: "Add word",
      }}
      none="No words yet. Add the names you say often."
      vocabulary={useVocabulary(dictionary)}
    />
  );
}
