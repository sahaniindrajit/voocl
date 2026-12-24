import { InfoIcon } from "@phosphor-icons/react";
import { AccessibilityAccess } from "@/components/accessibility-access";
import { DesktopAccess } from "@/components/desktop-access";
import { Stage } from "@/components/page";
import { Keys } from "@/components/keys";
import { ShortcutPresets } from "@/components/settings/shortcut-presets";
import { useDesktopAccess } from "@/hooks/use-desktop-access";
import { useShortcuts } from "@/hooks/use-shortcuts";

/** The setup's shortcut step where the desktop or macOS decides. Skip and Continue are in the step's bar. */
export function ShortcutsStep() {
  const { desktop } = useDesktopAccess();
  const { pushToTalk, handsFree } = useShortcuts();
  return (
    <>
      {pushToTalk !== "" && (
        <div className="mb-6">
          <Stage className="grid place-items-center px-6 py-10">
            <Keys shortcut={pushToTalk} size="lg" />
            <p className="mt-5 text-pencil">
              Hold these keys while you speak, and let go when you’re done.
            </p>
          </Stage>
        </div>
      )}
      {handsFree !== "" && (
        <p className="mb-5 flex items-center gap-2 text-sm text-pencil">
          <InfoIcon className="size-4 shrink-0" aria-hidden="true" />
          <span>
            For longer texts, press <Keys shortcut={handsFree} muted /> to start and again to stop.{" "}
            {desktop === null ? "Esc cancels." : "The ✕ on the floating bar cancels."}
          </span>
        </p>
      )}
      {desktop === null && (
        <div className="mb-3">
          <ShortcutPresets label="Use a different shortcut" align="start" />
        </div>
      )}
      <DesktopAccess />
      <AccessibilityAccess />
    </>
  );
}
