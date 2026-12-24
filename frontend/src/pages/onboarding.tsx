import { useState } from "react";
import { ModeStep } from "@/components/setup/mode-step";
import { MicrophoneStep } from "@/components/setup/microphone-check";
import { ShortcutStep } from "@/components/setup/shortcut-step";
import type { StepNav } from "@/components/setup/step-frame";
import { Welcome } from "@/components/setup/welcome";
import { TryIt } from "@/components/try-it";
import { useMissingKey } from "@/hooks/use-missing-key";
import { useSettings } from "@/hooks/use-settings";
import { closeWindow } from "@/lib/close-window";
import { reportError } from "@/lib/report-error";

/** First-run setup: a welcome, then one step at a time. */
export function OnboardingPage() {
  const { update } = useSettings();
  const [step, setStep] = useState(-1);
  const missingKey = useMissingKey();
  if (step < 0) {
    return (
      <Welcome
        onStart={() => {
          setStep(0);
        }}
      />
    );
  }
  const nav: StepNav = {
    at: step,
    onBack: () => {
      setStep(step - 1);
    },
    onNext: () => {
      setStep(step + 1);
    },
  };
  const done = update.bind(null, { onboardingDone: true });
  const finish = () => {
    done().then(closeWindow).catch(reportError);
  };
  const finishWithoutKey = () => {
    done().catch(reportError);
  };

  switch (step) {
    case 0:
      return <MicrophoneStep nav={nav} />;
    case 1:
      return <ModeStep nav={nav} />;
    case 2:
      // Without a key there's nothing to try yet: Home asks for it.
      return (
        <ShortcutStep
          nav={missingKey === undefined ? nav : { ...nav, onNext: finishWithoutKey }}
          last={missingKey !== undefined}
        />
      );
    default:
      return <TryIt nav={nav} onFinish={finish} />;
  }
}
