import type { ReactNode } from "react";
import { strikeOut } from "@/lib/strike";

/**
 * Words cleanup takes out, drawn the same way everywhere: pencil text with a
 * 1.5 px pencil line through it; red is only for recording. Screen readers
 * hear "removed" after them.
 */
export function Strike({ children }: { children: ReactNode }) {
  return (
    <s className="text-pencil decoration-pencil decoration-[1.5px] [text-decoration-skip-ink:none]">
      {children}
      <span className="sr-only"> (removed)</span>
    </s>
  );
}

/** What was said, with the words that aren't in text struck through. */
export function Struck({ raw, text }: { raw: string; text: string }) {
  return strikeOut(raw, text).map(({ word, out }, i) => (
    <span key={`${word}-${String(i)}`}>
      {i > 0 && " "}
      {out ? <Strike>{word}</Strike> : word}
    </span>
  ));
}
