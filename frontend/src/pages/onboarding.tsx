import { type ReactNode, useCallback, useState } from "react";
import { Logo } from "@/components/mark";
import { MicrophonePicker } from "@/components/settings/microphone-picker";
import { ModeNeeds } from "@/components/settings/mode-needs";
import { ModePicker } from "@/components/settings/mode-picker";
import { ShortcutPractice } from "@/components/setup/shortcut-practice";
import { ShortcutsStep } from "@/components/shortcuts-step";
import { TryIt } from "@/components/try-it";
import { Button } from "@/components/ui/button";
import { useAccessibility } from "@/hooks/use-accessibility";
import { ModelState, useModel } from "@/hooks/use-model";
import { Mode, useSettings } from "@/hooks/use-settings";
import { closeWindow } from "@/lib/close-window";
import { reportError } from "@/lib/report-error";

type Step = { name: string; title: string; intro: string; content: ReactNode; footer?: ReactNode };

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
      title: "Check your microphone",
      intro: "Say something. The bars should move.",
      content: <MicrophonePicker alwaysTest />,
      footer: <Button onClick={next}>Continue</Button>,
    },
    {
      name: "Mode",
      title: "Choose how Voocl writes",
      intro: "You can change this at any time in Settings.",
      content: (
        <>
          <ModePicker />
          <div className="mt-5 overflow-hidden rounded-xl border border-rule empty:hidden">
            <ModeNeeds />
          </div>
        </>
      ),
      footer: (
        <>
          <Button onClick={next} disabled={missing !== undefined}>
            Continue
          </Button>
          <span className="text-sm text-pencil">{missing}</span>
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
      title: "Try it",
      intro: "Your first dictation.",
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
      <div className="mx-auto flex min-h-full max-w-[36rem] flex-col px-8 pt-8 pb-10">
        <Progress names={steps.map((s) => s.name)} at={step} onBack={setStep} />
        <section aria-label={current.name} aria-current="step" className="mt-10">
          <h1 className="text-2xl font-bold tracking-tight">{current.title}</h1>
          <p className="mt-1.5 mb-7 text-pencil">{current.intro}</p>
          {current.content}
          {current.footer !== undefined && (
            <div className="mt-8 flex items-center gap-4">{current.footer}</div>
          )}
        </section>
      </div>
    </main>
  );
}

function Welcome({ onStart }: { onStart: () => void }) {
  return (
    <main className="grid h-full place-items-center bg-canvas px-8">
      <div className="max-w-[26rem] text-center">
        <Logo className="mx-auto size-16" />
        <h1 className="mt-7 text-2xl font-bold tracking-tight">Speak, and Voocl types</h1>
        <p className="mt-2 text-pencil">
          Hold a key, say what you want to write, and let go. Clean text appears where your cursor
          is, in any app.
        </p>
        <Button className="mt-8 h-10 px-6" onClick={onStart}>
          Set up Voocl
        </Button>
        <p className="mt-3 text-sm text-pencil">Takes about a minute.</p>
      </div>
    </main>
  );
}

/** Where the user is in the setup. Earlier steps can be opened again. */
function Progress({
  names,
  at,
  onBack,
}: {
  names: string[];
  at: number;
  onBack: (step: number) => void;
}) {
  return (
    <nav aria-label="Setup steps">
      <ol className="grid grid-flow-col gap-2">
        {names.map((name, i) => (
          <li key={name}>
            <button
              type="button"
              disabled={i >= at}
              aria-label={i < at ? `Change ${name.toLowerCase()}` : name}
              onClick={() => {
                onBack(i);
              }}
              className="group block w-full text-left disabled:cursor-default"
            >
              <span
                className={`block h-1 rounded-full transition-colors ${i <= at ? "bg-leaf" : "bg-line"}`}
              />
              <span
                className={`mt-2 block text-sm ${i === at ? "font-semibold text-ink" : i < at ? "text-pencil group-hover:text-ink" : "text-pencil/70"}`}
              >
                {name}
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
      <div className="mt-8 flex items-center gap-4">
        <Button onClick={onContinue} disabled={!done}>
          Continue
        </Button>
        {!done && (
          <Button variant="quiet" onClick={onContinue}>
            Skip
          </Button>
        )}
      </div>
    </>
  );
}

/** What the chosen mode still needs before the next step, if anything. */
function useMissing(): string | undefined {
  const { settings, hasOpenaiKey, hasAnthropicKey } = useSettings();
  const { status } = useModel();
  if (settings.mode === Mode.ModeOpenAI) return hasOpenaiKey ? undefined : "Save your key first.";
  if (settings.mode === Mode.ModeClaude && !hasAnthropicKey) return "Save your key first.";
  return status?.state === ModelState.StateMissing ? "Start the download first." : undefined;
}
