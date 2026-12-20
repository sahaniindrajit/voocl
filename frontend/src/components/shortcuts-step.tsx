import { AccessibilityAccess } from "@/components/accessibility-access";
import { DesktopAccess } from "@/components/desktop-access";
import { ShortcutPresets } from "@/components/settings/shortcut-presets";
import { Button } from "@/components/ui/button";
import { useAccessibility } from "@/hooks/use-accessibility";
import { useDesktopAccess } from "@/hooks/use-desktop-access";
import { useShortcuts } from "@/hooks/use-shortcuts";

/** The step of the setup about shortcuts. */
export function ShortcutsStep({ onContinue }: { onContinue: () => void }) {
  const { desktop, canAsk } = useDesktopAccess();
  const accessibility = useAccessibility();
  const { pushToTalk, handsFree } = useShortcuts();
  return (
    <>
      {pushToTalk !== "" && (
        <p className="pt-1.5">
          Hold <b>{pushToTalk}</b> while you speak, and let go when you’re done.
        </p>
      )}
      {handsFree !== "" && (
        <p className="mt-2">
          For longer texts, press <b>{handsFree}</b> to start and again to stop.{" "}
          {desktop === null ? "Esc cancels." : "The ✕ on the floating bar cancels."}
        </p>
      )}
      {desktop === null && (
        <div className="mt-3">
          <ShortcutPresets />
        </div>
      )}
      <DesktopAccess>
        <Button variant="quiet" onClick={onContinue}>
          Skip
        </Button>
      </DesktopAccess>
      <AccessibilityAccess>
        <Button variant="quiet" onClick={onContinue}>
          Skip
        </Button>
      </AccessibilityAccess>
      {!canAsk && !accessibility.missing && (
        <p className="mt-5">
          <Button onClick={onContinue}>Continue</Button>
        </p>
      )}
    </>
  );
}
