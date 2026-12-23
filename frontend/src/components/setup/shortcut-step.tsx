import { useCallback, useState } from "react";
import { type PracticeState, ShortcutPractice } from "@/components/setup/shortcut-practice";
import { type StepNav, StepFrame } from "@/components/setup/step-frame";
import { ShortcutsStep } from "@/components/shortcuts-step";
import { useAccessibility } from "@/hooks/use-accessibility";
import { useDesktopAccess } from "@/hooks/use-desktop-access";
import { useSettings } from "@/hooks/use-settings";

const notes: Record<PracticeState, string | undefined> = {
  waiting: "Press the shortcut to continue",
  other: "Choose which keys to use",
  done: undefined,
};

/** Practice where Voocl may watch the keyboard; elsewhere, what the desktop needs. */
export function ShortcutStep({ nav }: { nav: StepNav }) {
  const { desktop } = useSettings();
  const accessibility = useAccessibility();
  const { canAsk } = useDesktopAccess();
  const [state, setState] = useState<PracticeState>("waiting");
  const onState = useCallback((s: PracticeState) => {
    setState(s);
  }, []);
  const frame = {
    nav,
    title: "Learn your shortcut",
    intro: "Hold it to dictate in any app, and let go when you’re done.",
  };
  const skip = { label: "Skip", onClick: nav.onNext };

  if (desktop !== null || accessibility.missing) {
    const ready = !canAsk && !accessibility.missing;
    return (
      <StepFrame
        {...frame}
        note={ready ? undefined : "Allow it first, or skip for now"}
        skip={ready ? undefined : skip}
        primary={{ label: "Continue", onClick: nav.onNext, disabled: !ready }}
      >
        <ShortcutsStep />
      </StepFrame>
    );
  }
  const done = state === "done";
  return (
    <StepFrame
      {...frame}
      note={notes[state]}
      // While the card asks which keys to use, its two buttons are the choice.
      primary={{
        label: "Continue",
        onClick: nav.onNext,
        disabled: !done,
        hidden: state === "other",
      }}
    >
      <ShortcutPractice onState={onState} />
    </StepFrame>
  );
}
