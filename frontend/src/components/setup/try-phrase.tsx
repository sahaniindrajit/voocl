import { Check, RefreshCw } from "lucide-react";
import { SayExample } from "@/components/say-example";
import { Struck } from "@/components/struck";
import { Button } from "@/components/ui/button";
import type { Dictation } from "@/hooks/use-history";
import { Style } from "@/hooks/use-settings";
import { trySentences } from "@/lib/try-sentences";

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
  const shown = trySentences[idea % trySentences.length] ?? trySentences[0];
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
      <blockquote>
        <SayExample say={shown.say} result={shown.result} large />
      </blockquote>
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
          Try another sentence
        </Button>
      </p>
      {before && (
        <>
          <p className="mt-2 text-xs font-medium text-pencil">You said</p>
          {/* Kept words in ink; a line is drawn through the removed ones as you watch. */}
          <p className="mt-0.5 text-base text-ink">
            <Struck raw={entry.raw} text={entry.text} draw />
          </p>
        </>
      )}
    </div>
  );
}
