import { Check, RefreshCw } from "lucide-react";
import { Struck } from "@/components/struck";
import { Button } from "@/components/ui/button";
import type { Dictation } from "@/hooks/use-history";
import { Style } from "@/hooks/use-settings";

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
        <span className="inline-flex animate-pop items-center gap-2 text-base font-semibold text-ok tabular-nums">
          <Check className="size-4.5" strokeWidth={2.5} aria-hidden="true" />
          {`That’s it, ${(entry.latencyMs / 1000).toFixed(1)} s from speech to text`}
        </span>
        <Button variant="ghost" className="-mr-2" onClick={onAnother}>
          <RefreshCw />
          Try another
        </Button>
      </p>
      {before && (
        <>
          <p className="mt-2 text-xs font-medium text-pencil">You said</p>
          {/* Kept words in ink; the removed ones fade back as a line is drawn through them. */}
          <p className="mt-0.5 text-base text-ink [&_s]:[animation:strike-draw_400ms_ease-out_150ms_both] [&_s]:bg-[linear-gradient(var(--pencil),var(--pencil))] [&_s]:bg-[position:0_58%] [&_s]:bg-no-repeat [&_s]:no-underline [&_s]:opacity-60 motion-reduce:[&_s]:bg-[length:100%_1.5px]">
            <Struck raw={entry.raw} text={entry.text} />
          </p>
        </>
      )}
    </div>
  );
}
