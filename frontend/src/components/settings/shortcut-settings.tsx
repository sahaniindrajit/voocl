import { AccessibilityAccess } from "@/components/accessibility-access";
import { DesktopAccess } from "@/components/desktop-access";
import { Button } from "@/components/ui/button";
import { useAccessibility } from "@/hooks/use-accessibility";
import { useDesktopAccess } from "@/hooks/use-desktop-access";
import { keys } from "@/lib/shortcuts";
import { reportError } from "@/lib/report-error";
import { Setting } from "./setting";
import { ShortcutField } from "./shortcut-field";
import { ShortcutPresets } from "./shortcut-presets";

const handsFreeHint = "Press to start, press again to stop. Stops after 5 minutes.";
const editHint = "Select text, hold, and say what to change. Needs OpenAI or Claude mode.";

/** The shortcuts: to change here, or to look up where the desktop manages them. */
export function ShortcutSettings() {
  const { desktop } = useDesktopAccess();
  const accessibility = useAccessibility();
  if (desktop !== null) return <DesktopShortcuts />;
  return (
    <>
      {accessibility.missing && (
        <Setting name="Permissions">
          <AccessibilityAccess />
        </Setting>
      )}
      <Setting
        name="Push-to-talk"
        hint="Hold, speak, let go. Press Space meanwhile to go hands-free."
      >
        <ShortcutField action="pushToTalk" name="push-to-talk" several />
      </Setting>
      <Setting name="Hands-free" hint={handsFreeHint}>
        <ShortcutField action="handsFree" name="hands-free" optional several />
      </Setting>
      <Setting name="Edit selection" hint={editHint}>
        <ShortcutField action="editSelection" name="edit selection" optional />
      </Setting>
      <Setting name="Paste last">
        <ShortcutField action="pasteLast" name="paste last" optional />
      </Setting>
      <Setting name="Copy last">
        <ShortcutField action="copyLast" name="copy last" optional />
      </Setting>
      <Setting name="All shortcuts">
        <ShortcutPresets />
      </Setting>
    </>
  );
}

const actions = [
  { action: "pushToTalk", name: "Push-to-talk", hint: "Hold, speak, let go." },
  { action: "handsFree", name: "Hands-free", hint: handsFreeHint },
  { action: "editSelection", name: "Edit selection", hint: editHint },
  { action: "cancel", name: "Cancel", hint: "Or click the ✕ on the floating bar." },
  { action: "pasteLast", name: "Paste last", hint: undefined },
  { action: "copyLast", name: "Copy last", hint: undefined },
] as const;

function DesktopShortcuts() {
  const { desktop, missing, configure } = useDesktopAccess();
  const shortcuts = desktop?.shortcuts ?? {};
  return (
    <>
      {missing !== undefined && (
        <Setting name="Permissions">
          <DesktopAccess />
        </Setting>
      )}
      {(missing === undefined || missing === "pasting" || missing === "no-pasting") && (
        <>
          {actions.map(({ action, name, hint }) => (
            <Setting key={action} name={name} hint={hint}>
              <p className="py-1.5 font-semibold">{keys(shortcuts[action] ?? "None")}</p>
            </Setting>
          ))}
          <Setting name="All shortcuts">
            <p className="py-1.5">
              Your desktop manages these. Change them in its settings, on Voocl’s page.
            </p>
            {desktop?.configurable === true && (
              <Button
                variant="quiet"
                onClick={() => {
                  configure().catch(reportError);
                }}
              >
                Open its settings
              </Button>
            )}
          </Setting>
        </>
      )}
    </>
  );
}
