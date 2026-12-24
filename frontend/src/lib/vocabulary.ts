export type Field = "said" | "written";

/**
 * The labels of a list. Snippets start with what's said, then what's written.
 * The dictionary starts with the word, and what it may be heard as is second.
 */
export type VocabularyLabels = {
  /** The field that comes first; the other one is second. */
  first: Field;
  /** What one of the list is, such as "Word". */
  one: string;
  /** What several are, such as "words". */
  many: string;
  /** The names of the fields, and of the dictionary's columns. */
  said: string;
  written: string;
  saidPlaceholder: string;
  writtenPlaceholder: string;
  /** Whether what's written can have several lines. */
  multiline: boolean;
  /** The fields a line can't be saved without. */
  required: Field[];
  /** Says what to fill in while the add button is off. */
  requiredHint: string;
  /** The button that opens the form, and the one that saves a new line. */
  add: string;
};

/** The fields in the order they're read. */
export function fieldsOf(labels: VocabularyLabels): [Field, Field] {
  return labels.first === "said" ? ["said", "written"] : ["written", "said"];
}

/** What a word is also heard as, apart: "super base, supa base" is two. */
export function heardAs(said: string): string[] {
  return said
    .split(",")
    .map((part) => part.trim())
    .filter((part) => part !== "");
}

/** What a snippet's text is, for its icon. */
export type SnippetKind = "email" | "link" | "phone" | "list" | "text";

export function snippetKind(text: string): SnippetKind {
  const bare = text.trim();
  if (/^\S+@\S+\.\S+$/.test(bare)) return "email";
  if (/^(https?:\/\/|www\.)\S+$/i.test(bare)) return "link";
  if (/^\+?[\d\s()./-]{6,}$/.test(bare)) return "phone";
  return bare.includes("\n") ? "list" : "text";
}
