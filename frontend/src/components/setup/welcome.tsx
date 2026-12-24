import { ArrowRightIcon } from "@phosphor-icons/react";
import { Wordmark } from "@/components/mark";
import { WelcomeDemo } from "@/components/setup/welcome-demo";
import { Button } from "@/components/ui/button";
import { useEnter } from "@/hooks/use-enter";

/**
 * The first screen of the setup: a sentence as it's said, large, with what
 * Voocl cuts from it, as a small loop; under it what that is in words, and the
 * way on.
 */
export function Welcome({ onStart }: { onStart: () => void }) {
  useEnter(true, onStart);
  return (
    <main className="h-full overflow-y-auto bg-frame">
      <div className="mx-auto flex min-h-full w-full max-w-[76rem] flex-col px-16 pt-10 pb-14 max-sm:px-6 max-sm:py-6 shorter:pt-7 shorter:pb-9">
        <div>
          <Wordmark size="lg" />
        </div>
        <div data-demo="" className="my-auto py-10 max-sm:py-7 shorter:py-6">
          <WelcomeDemo />
        </div>
        <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-6">
          <div>
            <h1 className="text-xl type-title">Write with your voice, in any app</h1>
            <p className="mt-1.5 max-w-[52ch] text-pencil">
              Hold a shortcut and speak. Clean text appears where your cursor is, with your own
              OpenAI or Claude key, or fully offline.
            </p>
          </div>
          <Button size="xl" onClick={onStart}>
            Set up Voocl
            <ArrowRightIcon weight="bold" aria-hidden="true" />
          </Button>
        </div>
      </div>
    </main>
  );
}
