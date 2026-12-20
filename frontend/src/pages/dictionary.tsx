import { VocabularyPage } from "@/components/vocabulary-page";
import { dictionary, useVocabulary } from "@/hooks/use-vocabulary";

export function DictionaryPage() {
  return (
    <VocabularyPage
      title="Dictionary"
      intro="Names and terms Voocl should spell your way. If it keeps mishearing one, add what it hears on the left."
      labels={{
        said: "Sounds like, optional",
        saidPlaceholder: "Sounds like",
        written: "Word",
        writtenPlaceholder: "Word",
        multiline: false,
        add: "Add word",
      }}
      vocabulary={useVocabulary(dictionary)}
    />
  );
}
