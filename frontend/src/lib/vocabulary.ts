export type Field = "said" | "written";

export type VocabularyLabels = {
  /** The column headings, which also name the fields. */
  said: string;
  written: string;
  saidPlaceholder: string;
  writtenPlaceholder: string;
  /** Whether what's written can have several lines. */
  multiline: boolean;
  /** Whether what's written comes first, as in the dictionary. */
  writtenFirst: boolean;
  /** The fields a line can't be saved without. */
  required: Field[];
  /** Says what to fill in while the add button is off. */
  requiredHint: string;
  add: string;
};

/** The fields in the order the list shows them. */
export function order(labels: VocabularyLabels): [Field, Field] {
  return labels.writtenFirst ? ["written", "said"] : ["said", "written"];
}
