import { ArrowRightIcon } from "@phosphor-icons/react";
import { Wordmark } from "@/components/mark";
import { SetupShell } from "@/components/setup/setup-shell";
import { WelcomeDemo } from "@/components/setup/welcome-demo";
import { Button } from "@/components/ui/button";

/** The first screen of the setup: what Voocl does in words, and next to it as a small loop. */
export function Welcome({ onStart }: { onStart: () => void }) {
  return (
    <SetupShell
      asideClass="grid-cols-[minmax(0,5fr)_minmax(0,6fr)]"
      aside={
        <div className="flex h-full flex-col overflow-y-auto px-11 pt-9 pb-9">
          <div>
            <Wordmark size="lg" />
          </div>
          <div className="my-auto py-8">
            <h1 className="type-display text-hero leading-[1.02] text-balance">
              Write with your voice, in any app
            </h1>
            <p className="mt-5 max-w-[34ch] text-heading leading-6.5 text-white/75">
              Hold a shortcut and speak. Clean text appears where your cursor is, with your own
              OpenAI or Claude key, or fully offline.
            </p>
            <Button size="lg" className="mt-8 h-12 px-6" onClick={onStart}>
              Set up Voocl
              <ArrowRightIcon weight="bold" aria-hidden="true" />
            </Button>
          </div>
          <p className="text-sm text-white/65">Takes about a minute</p>
        </div>
      }
    >
      <div className="grid h-full place-items-center overflow-y-auto px-9 py-9">
        <WelcomeDemo />
      </div>
    </SetupShell>
  );
}
