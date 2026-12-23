import { VocabularyPage } from "@/components/vocabulary-page";
import { dictionary, useVocabulary } from "@/hooks/use-vocabulary";

export function DictionaryPage() {
  return (
    <VocabularyPage
      title="Dictionary"
      intro="Names and terms Voocl should spell your way. If it keeps mishearing one, add what it hears too."
      labels={{
        first: "written",
        said: "Also heard as",
        written: "Word",
        saidPlaceholder: "e.g. kuber nettis",
        writtenPlaceholder: "e.g. Kubernetes",
        multiline: false,
        required: ["written"],
        requiredHint: "Type a word to add it",
        add: "Add word",
      }}
      none="No words yet. Add the names and terms you say often."
      note={() => "Applies in every mode, including Local."}
      vocabulary={useVocabulary(dictionary)}
    />
  );
}
