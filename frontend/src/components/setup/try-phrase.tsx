import { Check, RefreshCw } from "lucide-react";
import { Struck } from "@/components/struck";
import { Button } from "@/components/ui/button";
import type { Dictation } from "@/hooks/use-history";
import { Style } from "@/hooks/use-settings";
import { count } from "@/lib/format";

/** Things to say, each showing something Voocl does. */
const ideas = [
  {
    say: "Um, can we move the call to Tuesday, no wait, Thursday?",
    shows: "Filler words and slips disappear",
  },
  {
    say: "Remind me to send the report on Friday and to book a table for four.",
    shows: "Punctuation comes without saying it",
  },
  {
    say: "Hey Sam, thanks for your help today. The new design looks great.",
    shows: "A whole message, ready to send",
  },
];

type TryPhraseProps = {
  idea: number;
  onAnother: () => void;
  /** The first dictation, once there is one. */
  result: Dictation | undefined;
};

/**
 * The top of the try-it card: the sentence to read aloud, and after the
 * dictation, what was said with the words cleanup took out struck through.
 * The text itself lands in the box under it.
 */
export function TryPhrase({ idea, onAnother, result }: TryPhraseProps) {
  const shown = ideas[idea % ideas.length] ?? ideas[0];
  if (result !== undefined) return <Result entry={result} onAnother={onAnother} />;
  return (
    <div>
      <p className="flex h-8 items-center justify-between text-sm text-pencil">
        Read this aloud
        <Button variant="ghost" className="-mr-2" onClick={onAnother}>
          <RefreshCw />
          Try another
        </Button>
      </p>
      <blockquote className="text-lg font-semibold tracking-[-0.01em]">“{shown?.say}”</blockquote>
      <p className="mt-1 text-sm text-pencil">{shown?.shows}</p>
    </div>
  );
}

function Result({ entry, onAnother }: { entry: Dictation; onAnother: () => void }) {
  const before = entry.style !== Style.StyleRaw && entry.raw !== entry.text && entry.raw !== "";
  return (
    <div aria-live="polite">
      <p className="flex h-8 items-center justify-between gap-4">
        <span className="flex items-center gap-2 font-semibold">
          <Check className="size-4.5 text-ok" strokeWidth={2.5} aria-hidden="true" />
          Done in {(entry.latencyMs / 1000).toFixed(1)} s, {count(entry.words, "word")}
        </span>
        <Button variant="ghost" className="-mr-2" onClick={onAnother}>
          <RefreshCw />
          Try another sentence
        </Button>
      </p>
      {before && (
        <p className="mt-1 text-lg tracking-[-0.01em] text-pencil [&_s]:animate-[strike_300ms_ease-out_both]">
          <span className="sr-only">You said: </span>
          <Struck raw={entry.raw} text={entry.text} />
        </p>
      )}
    </div>
  );
}
