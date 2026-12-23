import { Check, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Dictation } from "@/hooks/use-history";
import { Style } from "@/hooks/use-settings";
import { count } from "@/lib/format";
import { strikeOut } from "@/lib/strike";

/** Things to say, each showing something Voocl does. */
const ideas = [
  {
    say: "Um, can we move the call to Tuesday, no wait, Thursday?",
    shows: "Filler words and slips disappear.",
  },
  {
    say: "Remind me to send the report on Friday and to book a table for four.",
    shows: "Punctuation comes without saying it.",
  },
  {
    say: "Hey Sam, thanks for your help today. The new design looks great.",
    shows: "A whole message, ready to send.",
  },
];

type TryPhraseProps = {
  idea: number;
  onAnother: () => void;
  /** The first dictation, once there is one. */
  result: Dictation | undefined;
};

/**
 * The sentence to read aloud. After the first dictation, the same card shows
 * what was said with the words cleanup took out struck through, and the text.
 */
export function TryPhrase({ idea, onAnother, result }: TryPhraseProps) {
  const shown = ideas[idea % ideas.length] ?? ideas[0];
  return (
    <figure className="rounded-lg border border-rule bg-paper px-5 pt-4 pb-4">
      {result === undefined ? (
        <>
          <figcaption className="flex items-center justify-between text-sm text-pencil">
            Read this aloud
            <Button variant="ghost" className="-mr-2" onClick={onAnother}>
              <RefreshCw />
              Try another
            </Button>
          </figcaption>
          <blockquote className="mt-1 text-lg font-semibold tracking-[-0.01em]">
            “{shown?.say}”
          </blockquote>
          <p className="mt-1 text-sm text-pencil">{shown?.shows}</p>
        </>
      ) : (
        <Result entry={result} />
      )}
    </figure>
  );
}

function Result({ entry }: { entry: Dictation }) {
  const before = entry.style !== Style.StyleRaw && entry.raw !== entry.text && entry.raw !== "";
  return (
    <div aria-live="polite">
      <figcaption className="flex h-8 items-center gap-2 font-semibold">
        <Check className="size-4.5 text-ok" strokeWidth={2.5} aria-hidden="true" />
        Done in {(entry.latencyMs / 1000).toFixed(1)} s · {count(entry.words, "word")}
      </figcaption>
      {before && (
        <p className="mt-1.5 text-pencil" aria-label={`You said: ${entry.raw}`}>
          {strikeOut(entry.raw, entry.text).map(({ word, out }, i) => (
            <span key={`${word}-${String(i)}`}>
              {i > 0 && " "}
              {out ? <s className="decoration-pencil/60">{word}</s> : word}
            </span>
          ))}
        </p>
      )}
      <blockquote className="mt-1.5 animate-reveal text-lg font-semibold tracking-[-0.01em] whitespace-pre-wrap select-text">
        {entry.text}
      </blockquote>
    </div>
  );
}
