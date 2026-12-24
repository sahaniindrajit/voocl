import { cn } from "cn";
import type { ReactNode } from "react";
import { strikeOut, type StruckWord } from "@/lib/strike";

type StrikeProps = {
  children: ReactNode;
  /** Draws the line from left to right once, as cleanup takes the words out. */
  draw?: boolean;
  /** Such as a looping animation of the line, in the welcome. */
  className?: string;
  /** What screen readers hear after the words. */
  note?: string;
};

/**
 * Words cleanup takes out, drawn the same way everywhere: pencil text with a
 * 2 px line (3 where the text is large) in the voice's green through it, which can be drawn as you watch;
 * red is only for recording. Screen readers hear "removed" after them.
 */
export function Strike({ children, draw = false, className, note = "removed" }: StrikeProps) {
  return (
    <s
      className={cn(
        "bg-[linear-gradient(var(--strike),var(--strike))] bg-[length:100%_var(--strike-width,2px)] bg-[position:0_58%] bg-no-repeat text-pencil no-underline",
        draw && "animate-[strike-draw_400ms_ease-out_150ms_both] motion-reduce:animate-none",
        className,
      )}
    >
      {children}
      {note !== "" && <span className="sr-only"> ({note})</span>}
    </s>
  );
}

type StruckProps = {
  raw: string;
  text: string;
  /** Draws the lines once, as you watch. */
  draw?: boolean;
};

/** What was said, with the words that aren't in text struck through. */
export function Struck({ raw, text, draw = false }: StruckProps) {
  return <StruckWords words={strikeOut(raw, text)} draw={draw} />;
}

/** Words, with one line through each run of those that are out, spaces and all. */
export function StruckWords({ words, draw = false }: { words: StruckWord[]; draw?: boolean }) {
  const runs: { words: string; out: boolean }[] = [];
  for (const { word, out } of words) {
    const last = runs.at(-1);
    if (last?.out === out) last.words += ` ${word}`;
    else runs.push({ words: word, out });
  }
  return runs.map(({ words, out }, i) => (
    <span key={`${words}-${String(i)}`} className={out ? "select-none" : undefined}>
      {i > 0 && " "}
      {out ? <Strike draw={draw}>{words}</Strike> : words}
    </span>
  ));
}
