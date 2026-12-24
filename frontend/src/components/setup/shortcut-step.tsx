import { useCallback, useState } from "react";
import { type PracticeState, ShortcutPractice } from "@/components/setup/shortcut-practice";
import { InstallCount } from "@/components/setup/install-count";
import { type StepNav, StepFrame } from "@/components/setup/step-frame";
import { ShortcutsStep } from "@/components/shortcuts-step";
import { useAccessibility } from "@/hooks/use-accessibility";
import { useDesktopAccess } from "@/hooks/use-desktop-access";
import { useEnter } from "@/hooks/use-enter";
import { useSettings } from "@/hooks/use-settings";

/** Off, what turns Continue on; on, that Enter goes on too. */
const notes: Record<PracticeState, string> = {
  waiting: "Press the shortcut to continue",
  other: "Choose which keys to use",
  done: "Press Enter to continue",
};

/**
 * Practice where Voocl may watch the keyboard; elsewhere, what the desktop needs.
 * Without a key it's the last step, so it says what the last one does.
 */
export function ShortcutStep({ nav, last }: { nav: StepNav; last: boolean }) {
  const { desktop } = useSettings();
  const accessibility = useAccessibility();
  const { canAsk } = useDesktopAccess();
  const [state, setState] = useState<PracticeState>("waiting");
  const onState = useCallback((s: PracticeState) => {
    setState(s);
  }, []);
  const frame = {
    nav,
    last,
    title: "Learn your shortcut",
    intro: "Hold it to dictate in any app, and let go when you’re done",
  };
  const skip = { label: "Skip", onClick: nav.onNext };
  const access = desktop !== null || accessibility.missing;
  const ready = access ? !canAsk && !accessibility.missing : state === "done";
  useEnter(ready, nav.onNext);

  if (access) {
    return (
      <StepFrame
        {...frame}
        note={ready ? "Press Enter to continue" : "Allow it first, or skip for now"}
        skip={ready ? undefined : skip}
        primary={{ label: "Continue", onClick: nav.onNext, disabled: !ready }}
      >
        <ShortcutsStep />
        {last && <InstallCount />}
      </StepFrame>
    );
  }
  return (
    <StepFrame
      {...frame}
      note={notes[state]}
      // While the card asks which keys to use, Continue stays, off, so the bar never moves.
      skip={{ ...skip, hidden: ready }}
      primary={{ label: "Continue", onClick: nav.onNext, disabled: !ready }}
    >
      <ShortcutPractice onState={onState} />
      {last && <InstallCount />}
    </StepFrame>
  );
}
