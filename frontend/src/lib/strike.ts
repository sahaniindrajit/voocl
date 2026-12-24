/** A word of what was said, and whether cleanup took it out. */
export type StruckWord = { word: string; out: boolean };

const longest = 200;

const plain = (word: string) => word.toLowerCase().replace(/[^\p{L}\p{N}']/gu, "");

/**
 * Marks the words of raw that aren't in text, such as filler words and slips,
 * by the longest run of words both share in order. Longer texts aren't compared
 * and come back unmarked.
 */
export function strikeOut(raw: string, text: string): StruckWord[] {
  const said = raw.split(/\s+/).filter((w) => w !== "");
  const kept = text
    .split(/\s+/)
    .map(plain)
    .filter((w) => w !== "");
  if (said.length > longest || kept.length > longest) {
    return said.map((word) => ({ word, out: false }));
  }
  // lengths[i][j]: the longest common run of said[i:] and kept[j:].
  const lengths = Array.from({ length: said.length + 1 }, () =>
    new Array<number>(kept.length + 1).fill(0),
  );
  for (let i = said.length - 1; i >= 0; i--) {
    for (let j = kept.length - 1; j >= 0; j--) {
      const row = lengths[i] ?? [];
      const next = lengths[i + 1] ?? [];
      row[j] =
        plain(said[i] ?? "") === kept[j]
          ? (next[j + 1] ?? 0) + 1
          : Math.max(next[j] ?? 0, row[j + 1] ?? 0);
    }
  }
  const at = (i: number, j: number) => lengths[i]?.[j] ?? 0;
  const words: StruckWord[] = [];
  let i = 0;
  let j = 0;
  while (i < said.length) {
    const word = said[i] ?? "";
    // A later word of raw can match as well: this one is a repeat or a slip.
    const needed = at(i + 1, j) < at(i, j);
    if (needed && j < kept.length && plain(word) === kept[j] && at(i, j) === at(i + 1, j + 1) + 1) {
      words.push({ word, out: false });
      i++;
      j++;
    } else if (needed && at(i, j + 1) === at(i, j)) {
      j++; // a word of text that raw doesn't have
    } else {
      words.push({ word, out: true });
      i++;
    }
  }
  return words;
}

/** How many of the words said aren't in text. */
export function wordsCut(raw: string, text: string): number {
  return strikeOut(raw, text).filter(({ word, out }) => out && plain(word) !== "").length;
}
