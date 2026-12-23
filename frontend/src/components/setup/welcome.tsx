import { Wordmark } from "@/components/mark";
import { WelcomeDemo } from "@/components/setup/welcome-demo";
import { Button } from "@/components/ui/button";

/** The first screen of the setup: what Voocl does, shown once as a small loop. */
export function Welcome({ onStart }: { onStart: () => void }) {
  return (
    <main className="grid h-full overflow-y-auto bg-canvas px-8 py-10">
      <div className="m-auto w-full max-w-[36rem] text-center">
        <Wordmark size="lg" />
        <h1 className="mt-11 text-2xl font-semibold tracking-[-0.015em] text-balance">
          Write with your voice, in any app
        </h1>
        <p className="mx-auto mt-3 max-w-[30rem] text-balance text-pencil">
          Hold a shortcut and speak. Clean text appears where your cursor is, with your own OpenAI
          or Claude key, or fully offline.
        </p>
        <div className="mt-8">
          <WelcomeDemo />
        </div>
        {/* 40 px under the card; the demo's floating bar hangs 16 px into that. */}
        <Button size="lg" className="mt-10 min-w-[200px]" onClick={onStart}>
          Set up Voocl
        </Button>
        <p className="mt-3 text-sm text-pencil">Takes about a minute</p>
      </div>
    </main>
  );
}
