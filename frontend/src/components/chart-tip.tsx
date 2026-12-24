/** What the words of a day or an hour look like while it's pointed at, the same in every chart. */
export const chartTip =
  "pointer-events-none absolute z-10 flex h-6 items-center gap-2 rounded-md bg-ink px-2.5 text-xs whitespace-nowrap text-paper shadow-float";

/** The words, then when, on one line. */
export function TipText({ words, name }: { words: string; name: string }) {
  return (
    <>
      <span className="font-semibold tabular-nums">{words}</span>
      <span className="opacity-80">{name}</span>
    </>
  );
}
