import { type ReactNode, useCallback, useState } from "react";
import { Logo } from "@/components/mark";
import { ModePicker } from "@/components/settings/mode-picker";
import { MicrophoneCheck } from "@/components/setup/microphone-check";
import { ShortcutPractice } from "@/components/setup/shortcut-practice";
import { WelcomeDemo } from "@/components/setup/welcome-demo";
import { ShortcutsStep } from "@/components/shortcuts-step";
import { TryIt } from "@/components/try-it";
import { Button } from "@/components/ui/button";
import { useAccessibility } from "@/hooks/use-accessibility";
import { ModelState, useModel } from "@/hooks/use-model";
import { Mode, useSettings } from "@/hooks/use-settings";
import { closeWindow } from "@/lib/close-window";
import { reportError } from "@/lib/report-error";

type Step = { name: string; title: string; intro: ReactNode; content: ReactNode };

const stepNames = ["Microphone", "Mode", "Shortcut", "Try it"];

/** First-run setup: one step at a time. */
export function OnboardingPage() {
  const { update } = useSettings();
  const [step, setStep] = useState(-1);
  const missing = useMissing();
  const next = () => {
    setStep(step + 1);
  };

  if (step < 0) return <Welcome onStart={next} />;

  const steps: Step[] = [
    {
      name: "Microphone",
      title: "Say something",
      intro: "Check that Voocl hears you. Any sentence will do.",
      content: (
        <>
          <MicrophoneCheck />
          <Footer>
            <Button onClick={next}>Continue</Button>
          </Footer>
        </>
      ),
    },
    {
      name: "Mode",
      title: "Choose how Voocl writes",
      intro: "Fast in the cloud, or private on this computer. You can switch later.",
      content: (
        <>
          <ModePicker />
          <Footer>
            <Button onClick={next} disabled={missing !== undefined}>
              Continue
            </Button>
            <span className="text-sm text-pencil">{missing}</span>
          </Footer>
        </>
      ),
    },
    {
      name: "Shortcut",
      title: "Learn your shortcut",
      intro: "Hold it to dictate in any app, and let go when you’re done.",
      content: <ShortcutContent onContinue={next} />,
    },
    {
      name: "Try it",
      title: "Your first dictation",
      intro: "Read a sentence aloud, and watch it turn into clean text.",
      content: (
        <TryIt
          onFinish={() => {
            update({ onboardingDone: true }).then(closeWindow).catch(reportError);
          }}
        />
      ),
    },
  ];
  const current = steps[step] ?? steps[0];
  if (current === undefined) return null;

  return (
    <main className="h-full overflow-y-auto bg-canvas">
      <div className="mx-auto flex min-h-full max-w-[36rem] flex-col px-8 pt-7 pb-10">
        <Progress at={step} onBack={setStep} />
        <section aria-label={current.name} aria-current="step" className="mt-10">
          <h1 className="text-xl font-semibold">{current.title}</h1>
          <p className="mt-1.5 mb-7 max-w-[60ch] text-pencil">{current.intro}</p>
          {current.content}
        </section>
      </div>
    </main>
  );
}

function Footer({ children }: { children: ReactNode }) {
  return <div className="mt-8 flex items-center gap-4">{children}</div>;
}

function Welcome({ onStart }: { onStart: () => void }) {
  return (
    <main className="grid h-full overflow-y-auto bg-canvas px-8 py-10">
      <div className="m-auto w-full max-w-[30rem] text-center">
        <Logo className="mx-auto size-12" />
        <h1 className="mt-6 text-2xl font-semibold tracking-[-0.02em]">
          Write with your voice, in any app
        </h1>
        <p className="mx-auto mt-2 max-w-[40ch] text-pencil">
          Hold a shortcut and speak. Let go, and clean text appears where your cursor is.
        </p>
        <div className="mt-8">
          <WelcomeDemo />
        </div>
        <Button size="lg" className="mt-9" onClick={onStart}>
          Set up Voocl
        </Button>
        <p className="mt-3 text-sm text-pencil">{stepNames.join(", ")}. About a minute.</p>
      </div>
    </main>
  );
}

/** Where the user is in the setup. Earlier steps can be opened again. */
function Progress({ at, onBack }: { at: number; onBack: (step: number) => void }) {
  return (
    <nav aria-label="Setup steps">
      <p className="mb-2.5 text-sm text-pencil tabular-nums">
        Step {at + 1} of {stepNames.length}
      </p>
      <ol className="grid grid-cols-4 gap-1.5">
        {stepNames.map((name, i) => (
          <li key={name}>
            <button
              type="button"
              disabled={i >= at}
              aria-label={i < at ? `Change ${name.toLowerCase()}` : name}
              aria-current={i === at ? "step" : undefined}
              title={name}
              onClick={() => {
                onBack(i);
              }}
              className="group block w-full py-1.5 disabled:cursor-default"
            >
              <span className="block h-1 overflow-hidden rounded-full bg-control/40">
                <span
                  className={`block h-full rounded-full bg-leaf transition-[width] duration-500 group-enabled:group-hover:bg-[color-mix(in_oklch,var(--leaf),black_12%)] ${i < at ? "w-full" : i === at ? "w-1/2" : "w-0"}`}
                />
              </span>
            </button>
          </li>
        ))}
      </ol>
    </nav>
  );
}

/** Practice where Voocl may watch the keyboard; elsewhere, what the desktop needs. */
function ShortcutContent({ onContinue }: { onContinue: () => void }) {
  const { desktop } = useSettings();
  const accessibility = useAccessibility();
  const [done, setDone] = useState(false);
  const onDone = useCallback((d: boolean) => {
    setDone(d);
  }, []);
  if (desktop !== null || accessibility.missing) return <ShortcutsStep onContinue={onContinue} />;
  return (
    <>
      <ShortcutPractice onDone={onDone} />
      <Footer>
        <Button onClick={onContinue} disabled={!done}>
          Continue
        </Button>
        {!done && (
          <Button variant="ghost" onClick={onContinue}>
            Skip
          </Button>
        )}
      </Footer>
    </>
  );
}

/** What the chosen mode still needs before the next step, if anything. */
function useMissing(): string | undefined {
  const { settings, hasOpenaiKey, hasAnthropicKey } = useSettings();
  const { status } = useModel();
  if (settings.mode === Mode.ModeOpenAI) return hasOpenaiKey ? undefined : "Save your key first.";
  if (settings.mode === Mode.ModeClaude && !hasAnthropicKey) return "Save your key first.";
  return status?.state === ModelState.StateMissing && status.done === 0
    ? "Start the download first."
    : undefined;
}
