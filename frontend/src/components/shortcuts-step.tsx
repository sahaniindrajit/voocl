import { Info } from "lucide-react";
import { AccessibilityAccess } from "@/components/accessibility-access";
import { DesktopAccess } from "@/components/desktop-access";
import { Keys } from "@/components/keys";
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
        <div className="mb-6 grid place-items-center rounded-lg border border-rule bg-paper px-6 py-8">
          <Keys shortcut={pushToTalk} size="lg" />
          <p className="mt-4 text-pencil">
            Hold these keys while you speak, and let go when you’re done.
          </p>
        </div>
      )}
      {handsFree !== "" && (
        <p className="mb-5 flex items-center gap-2 text-sm text-pencil">
          <Info className="size-4 shrink-0" aria-hidden="true" />
          <span>
            For longer texts, press <Keys shortcut={handsFree} /> to start and again to stop.{" "}
            {desktop === null ? "Esc cancels." : "The ✕ on the floating bar cancels."}
          </span>
        </p>
      )}
      {desktop === null && (
        <div className="mb-3">
          <ShortcutPresets label="Use a different shortcut" />
        </div>
      )}
      <DesktopAccess>
        <Button variant="ghost" onClick={onContinue}>
          Skip
        </Button>
      </DesktopAccess>
      <AccessibilityAccess>
        <Button variant="ghost" onClick={onContinue}>
          Skip
        </Button>
      </AccessibilityAccess>
      {!canAsk && !accessibility.missing && (
        <p className="mt-8">
          <Button onClick={onContinue}>Continue</Button>
        </p>
      )}
    </>
  );
}
