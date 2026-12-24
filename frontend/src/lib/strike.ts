/** A word of what was said, and whether cleanup took it out. */
export type StruckWord = { word: string; out: boolean };

const longest = 200;

/** A word to compare: without its signs and case, and with either apostrophe. */
const plain = (word: string) =>
  word
    .toLowerCase()
    .replaceAll("’", "'")
    .replace(/[^\p{L}\p{N}']/gu, "");

/** Words said, the words they became, or both where cleanup kept them. */
type Step = { said?: string; written?: string };

/** The words of a text; signs that stand alone, such as a dash, stay with the word before. */
function wordsOf(text: string): string[] {
  const words: string[] = [];
  for (const word of text.split(/\s+/).filter((w) => w !== "")) {
    const last = words.at(-1);
    if (plain(word) === "" && last !== undefined) words[words.length - 1] = `${last} ${word}`;
    else words.push(word);
  }
  return words;
}

/** A word can be written as up to this many, and the other way round. */
const mostParts = 3;

/** Words said that were kept as words written: how many of each. */
type Match = { said: number; written: number };

/**
 * How the words at i of said and at j of written match: one for one, or a few
 * that are the same when put together, such as "table driven" and
 * "table-driven". Undefined if they don't.
 */
function matchAt(said: string[], i: number, written: string[], j: number): Match | undefined {
  if (said[i] === written[j] && i < said.length && j < written.length)
    return { said: 1, written: 1 };
  const joined = (words: string[], from: number, n: number) => {
    const part = words.slice(from, from + n);
    return part.length === n && part.every((w) => w !== "") ? part.join("") : undefined;
  };
  const one = { said: joined(said, i, 1), written: joined(written, j, 1) };
  if (one.said === undefined || one.written === undefined) return undefined;
  for (let n = 2; n <= mostParts; n++) {
    if (joined(said, i, n) === one.written) return { said: n, written: 1 };
    if (joined(written, j, n) === one.said) return { said: 1, written: n };
  }
  return undefined;
}

/**
 * Lines up what was said with what was written, by the longest run of words
 * both share in order. Undefined for longer texts, which aren't compared.
 */
function align(raw: string, text: string): Step[] | undefined {
  const said = raw.split(/\s+/).filter((w) => w !== "");
  const written = wordsOf(text);
  if (said.length > longest || written.length > longest) return undefined;
  const spoken = said.map(plain);
  const kept = written.map(plain);
  // lengths[i][j]: the longest common run of said[i:] and written[j:], in words.
  const lengths = Array.from({ length: said.length + 1 }, () =>
    new Array<number>(kept.length + 1).fill(0),
  );
  const at = (i: number, j: number) => lengths[i]?.[j] ?? 0;
  /** The run with the words at i and j matched, or -1 if they don't. */
  const matched = (i: number, j: number) => {
    const match = matchAt(spoken, i, kept, j);
    return match === undefined
      ? -1
      : at(i + match.said, j + match.written) + Math.max(match.said, match.written);
  };
  for (let i = said.length - 1; i >= 0; i--) {
    for (let j = kept.length - 1; j >= 0; j--) {
      const row = lengths[i];
      if (row !== undefined) row[j] = Math.max(matched(i, j), at(i + 1, j), at(i, j + 1));
    }
  }
  const steps: Step[] = [];
  let i = 0;
  let j = 0;
  while (i < said.length) {
    if (at(i + 1, j) === at(i, j)) {
      // A later word of raw can match as well: this one is a repeat or a slip.
      steps.push({ said: said[i] ?? "" });
      i++;
    } else if (matched(i, j) === at(i, j)) {
      const match = matchAt(spoken, i, kept, j) ?? { said: 1, written: 1 };
      steps.push({
        said: said.slice(i, i + match.said).join(" "),
        written: written.slice(j, j + match.written).join(" "),
      });
      i += match.said;
      j += match.written;
    } else {
      steps.push({ written: written[j] ?? "" }); // a word of text that raw doesn't have
      j++;
    }
  }
  for (; j < written.length; j++) steps.push({ written: written[j] ?? "" });
  return steps;
}

/**
 * Marks the words of raw that aren't in text, such as filler words and slips.
 * Longer texts aren't compared and come back unmarked.
 */
export function strikeOut(raw: string, text: string): StruckWord[] {
  const steps = align(raw, text) ?? raw.split(/\s+/).map((said) => ({ said, written: said }));
  return steps.flatMap(({ said, written }: Step) =>
    said === undefined || said === "" ? [] : [{ word: said, out: written === undefined }],
  );
}

/** How many of the words said aren't in text. */
export function wordsCut(raw: string, text: string): number {
  return strikeOut(raw, text).filter(({ word, out }) => out && plain(word) !== "").length;
}

/** How many of a text's words may be new before showing the cuts in it says little. */
const mostNew = 0.2;

/**
 * The text as it was written, with the words cleanup cut put back where they
 * were said, marked. Undefined where that wouldn't read well: with nothing
 * cut, more cut than kept, a text with its own lines, or one that was
 * rewritten or translated rather than cleaned up.
 */
export function withCuts(raw: string, text: string): StruckWord[] | undefined {
  if (text.includes("\n")) return undefined;
  const steps = align(raw, text);
  if (steps === undefined) return undefined;
  const count = (test: (s: Step) => boolean) => steps.filter(test).length;
  const cut = count((s) => s.written === undefined);
  const kept = count((s) => s.written !== undefined && s.said !== undefined);
  const added = count((s) => s.said === undefined);
  if (cut === 0 || cut > kept || added > (kept + added) * mostNew) return undefined;
  return steps.map(({ said, written }) => ({
    word: written ?? said ?? "",
    out: written === undefined,
  }));
}
