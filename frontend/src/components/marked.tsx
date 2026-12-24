import { marks } from "@/lib/marks";

/** A text with what was searched for marked in it. */
export function Marked({ text, search }: { text: string; search: string }) {
  return marks(text, search).map((run, i) =>
    run.found ? (
      <mark key={i} className="rounded-xs bg-mark text-ink">
        {run.text}
      </mark>
    ) : (
      run.text
    ),
  );
}
