import { useState } from "react";
import { ModeStep } from "@/components/setup/mode-step";
import { MicrophoneStep } from "@/components/setup/microphone-check";
import { ShortcutStep } from "@/components/setup/shortcut-step";
import type { StepNav } from "@/components/setup/step-frame";
import { Welcome } from "@/components/setup/welcome";
import { TryIt } from "@/components/try-it";
import { useSettings } from "@/hooks/use-settings";
import { closeWindow } from "@/lib/close-window";
import { reportError } from "@/lib/report-error";

/** First-run setup: a welcome, then one step at a time. */
export function OnboardingPage() {
  const { update } = useSettings();
  const [step, setStep] = useState(-1);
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
  const finish = () => {
    update({ onboardingDone: true }).then(closeWindow).catch(reportError);
  };

  switch (step) {
    case 0:
      return <MicrophoneStep nav={nav} />;
    case 1:
      return <ModeStep nav={nav} />;
    case 2:
      return <ShortcutStep nav={nav} />;
    default:
      return <TryIt nav={nav} onFinish={finish} />;
  }
}
