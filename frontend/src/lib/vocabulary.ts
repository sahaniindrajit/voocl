export type Field = "said" | "written";

/** Both lists read from left to right: what's said, an arrow, what's written. */
export type VocabularyLabels = {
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
