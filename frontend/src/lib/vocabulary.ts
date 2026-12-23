export type Field = "said" | "written";

/**
 * The labels of a list. Snippets read from left to right: what's said, an
 * arrow, what's written. The dictionary starts with the word, and what it may
 * be heard as comes second, quieter, without an arrow.
 */
export type VocabularyLabels = {
  /** The field in the first column; the other one is second. */
  first: Field;
  /** The column headings, which also name the fields. */
  said: string;
  written: string;
  saidPlaceholder: string;
  writtenPlaceholder: string;
  /** Whether what's written can have several lines. */
  multiline: boolean;
  /** Whether what's said is shown in quotes, as words to say. */
  quoted: boolean;
  /** The fields a line can't be saved without. */
  required: Field[];
  /** Says what to fill in while the add button is off. */
  requiredHint: string;
  /** The button that opens the form, and the one that saves a new line. */
  add: string;
};

/** The column of a field: the first one or the second. */
export function columnOf(labels: VocabularyLabels, field: Field): string {
  return labels.first === field ? "col-start-2" : "col-start-4";
}

/** Whether the list reads from what's said to what's written, with an arrow between. */
export function hasArrow(labels: VocabularyLabels): boolean {
  return labels.first === "said";
}

/** The fields in the order they're read: the first column's, then the second's. */
export function fieldsOf(labels: VocabularyLabels): [Field, Field] {
  return labels.first === "said" ? ["said", "written"] : ["written", "said"];
}
