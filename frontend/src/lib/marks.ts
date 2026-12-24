/** A run of a text, and whether it's what was searched for. */
export type Run = { text: string; found: boolean };

/** Splits a text at every place that has the search in it, in any case. */
export function marks(text: string, search: string): Run[] {
  const runs: Run[] = [];
  const add = (from: number, to: number, found: boolean) => {
    if (to > from) runs.push({ text: text.slice(from, to), found });
  };
  let from = 0;
  for (const at of placesOf(text, search)) {
    add(from, at, false);
    add(at, at + search.length, true);
    from = at + search.length;
  }
  add(from, text.length, false);
  return runs;
}

/** How many characters of a long text show before the first place found in it. */
const before = 60;

/** A text from a little before what was searched for, if it's far into it, so a preview shows it. */
export function startNear(text: string, search: string): string {
  const [first] = placesOf(text, search);
  if (first === undefined || first < before * 2) return text;
  const space = text.indexOf(" ", first - before);
  return `…${text.slice(space === -1 || space > first ? first : space + 1)}`;
}

function placesOf(text: string, search: string): number[] {
  if (search === "") return [];
  // Only letters that are as long in lower case keep their places.
  const lower = text.toLowerCase();
  const [inText, find] =
    lower.length === text.length ? [lower, search.toLowerCase()] : [text, search];
  const places: number[] = [];
  for (let at = inText.indexOf(find); at !== -1; at = inText.indexOf(find, at + find.length))
    places.push(at);
  return places;
}
