import { useCallback, useId, useState } from "react";
import { type PracticeState, ShortcutPractice } from "@/components/setup/shortcut-practice";
import { type StepNav, StepFrame } from "@/components/setup/step-frame";
import { ShortcutsStep } from "@/components/shortcuts-step";
import { Button } from "@/components/ui/button";
import { useAccessibility } from "@/hooks/use-accessibility";
import { useDesktopAccess } from "@/hooks/use-desktop-access";
import { useSettings } from "@/hooks/use-settings";

/** Practice where Voocl may watch the keyboard; elsewhere, what the desktop needs. */
export function ShortcutStep({ nav }: { nav: StepNav }) {
  const { desktop } = useSettings();
  const accessibility = useAccessibility();
  const { canAsk } = useDesktopAccess();
  const [state, setState] = useState<PracticeState>("waiting");
  const onState = useCallback((s: PracticeState) => {
    setState(s);
  }, []);
  const noteId = useId();
  const frame = {
    nav,
    title: "Learn your shortcut",
    intro: "Hold it to dictate in any app, and let go when you’re done.",
  };

  if (desktop !== null || accessibility.missing) {
    const ready = !canAsk && !accessibility.missing;
    return (
      <StepFrame {...frame} actions={ready && <Button onClick={nav.onNext}>Continue</Button>}>
        <ShortcutsStep onSkip={nav.onNext} />
      </StepFrame>
    );
  }
  // While other keys were pressed, the choice is in the practice itself.
  const actions =
    state === "other" ? undefined : state === "done" ? (
      <Button onClick={nav.onNext}>Continue</Button>
    ) : (
      <>
        <Button variant="outline" onClick={nav.onNext}>
          Skip
        </Button>
        <Button disabled aria-describedby={noteId}>
          Continue
        </Button>
      </>
    );
  return (
    <StepFrame
      {...frame}
      noteId={noteId}
      note={state === "waiting" ? "Press the shortcut to continue." : undefined}
      actions={actions}
    >
      <ShortcutPractice onState={onState} />
    </StepFrame>
  );
}
