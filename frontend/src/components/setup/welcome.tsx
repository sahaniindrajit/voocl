import { ArrowRightIcon } from "@phosphor-icons/react";
import { Wordmark } from "@/components/mark";
import { SetupShell } from "@/components/setup/setup-shell";
import { WelcomeDemo } from "@/components/setup/welcome-demo";
import { Button } from "@/components/ui/button";
import { useEnter } from "@/hooks/use-enter";

/** The first screen of the setup: what Voocl does in words, and next to it as a small loop. */
export function Welcome({ onStart }: { onStart: () => void }) {
  useEnter(true, onStart);
  return (
    <SetupShell
      asideClass="grid-cols-[minmax(0,5fr)_minmax(0,6fr)] max-sm:auto-rows-max max-sm:grid-cols-1 max-sm:overflow-y-auto"
      aside={
        <div className="flex h-full flex-col overflow-y-auto px-11 py-9 max-sm:px-6 max-sm:py-6 shorter:py-6">
          <div>
            <Wordmark size="lg" />
          </div>
          <div className="my-auto py-8 shorter:py-4">
            <h1 className="type-display text-hero leading-[1.02] text-balance max-sm:text-2xl shorter:text-[3rem]">
              Write with your voice, in any app
            </h1>
            <p className="mt-5 max-w-[34ch] text-heading leading-6.5 text-white/75">
              Hold a shortcut and speak. Clean text appears where your cursor is, with your own
              OpenAI or Claude key, or fully offline.
            </p>
            <Button size="xl" className="mt-8 shorter:mt-5" onClick={onStart}>
              Set up Voocl
              <ArrowRightIcon weight="bold" aria-hidden="true" />
            </Button>
          </div>
          <p className="text-sm text-white/65">Takes a minute or two</p>
        </div>
      }
    >
      <div
        data-demo=""
        className="grid h-full place-items-center overflow-y-auto px-9 py-9 shorter:py-5"
      >
        <WelcomeDemo />
      </div>
    </SetupShell>
  );
}
