import { ArrowsClockwiseIcon, CheckIcon } from "@phosphor-icons/react";
import type { ReactNode } from "react";
import { Struck } from "@/components/struck";
import { Button } from "@/components/ui/button";
import type { Dictation } from "@/hooks/use-history";
import { Style, useSettings } from "@/hooks/use-settings";
import { trySentences } from "@/lib/try-sentences";

type TryPhraseProps = {
  idea: number;
  onAnother: () => void;
  /** The first dictation, once there is one. */
  result: Dictation | undefined;
};

/**
 * The top of the try-it card: the sentence to read aloud and what to watch
 * for, and after the dictation, what was said with the words cleanup took
 * out struck through. The text itself lands in the box under it. "Try
 * another" is in the same place, with the same name, in every state.
 */
export function TryPhrase({ idea, onAnother, result }: TryPhraseProps) {
  const { settings } = useSettings();
  const sentences = trySentences(settings.mode);
  const shown = sentences[idea % sentences.length] ?? sentences[0];
  const another = (
    <Button variant="ghost" className="-mr-2" onClick={onAnother}>
      <ArrowsClockwiseIcon />
      Try another
    </Button>
  );
  if (result !== undefined) return <Result entry={result} another={another} />;
  return (
    <div>
      <p className="flex h-8 items-center justify-between text-sm text-pencil">
        Read this aloud
        {another}
      </p>
      <blockquote className="type-display text-figure leading-9 text-balance text-ink">
        “{shown.say}”
      </blockquote>
      <p className="mt-2 text-sm text-pencil">{shown.watch}</p>
    </div>
  );
}

function Result({ entry, another }: { entry: Dictation; another: ReactNode }) {
  const before = entry.style !== Style.StyleRaw && entry.raw !== entry.text && entry.raw !== "";
  return (
    <div aria-live="polite">
      <p className="flex h-8 items-center justify-between gap-4">
        <span className="inline-flex animate-pop items-center gap-2 text-base font-semibold text-ok tabular-nums">
          <CheckIcon className="size-4.5" weight="bold" aria-hidden="true" />
          {`That’s it, ${(entry.latencyMs / 1000).toFixed(1)} s from speech to text`}
        </span>
        {another}
      </p>
      {before && (
        <>
          <p className="mt-2 text-sm text-pencil">You said</p>
          {/* Kept words in ink; a line is drawn through the removed ones as you watch. */}
          <p className="mt-0.5 text-base text-ink">
            <Struck raw={entry.raw} text={entry.text} draw />
          </p>
        </>
      )}
    </div>
  );
}
