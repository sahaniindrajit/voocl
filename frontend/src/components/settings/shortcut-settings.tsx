import {
  ClipboardTextIcon,
  CopyIcon,
  LockSimpleIcon,
  MagicWandIcon,
  MicrophoneIcon,
  XCircleIcon,
} from "@phosphor-icons/react";
import { AccessibilityAccess } from "@/components/accessibility-access";
import { DesktopAccess } from "@/components/desktop-access";
import { Keys } from "@/components/keys";
import { Row, Section } from "@/components/page";
import { Button } from "@/components/ui/button";
import { useAccessibility } from "@/hooks/use-accessibility";
import { useDesktopAccess } from "@/hooks/use-desktop-access";
import { keys } from "@/lib/shortcuts";
import { reportError } from "@/lib/report-error";
import { Setting } from "./setting";
import { ShortcutField } from "./shortcut-field";
import { ShortcutPresets } from "./shortcut-presets";

const handsFreeHint = "Press to start, again to stop. Stops after 5 minutes.";
const editHint = "Select text, hold, say the change. Not in Local.";

/** The shortcuts: to change here, or to look up where the desktop manages them. */
export function ShortcutSettings() {
  const { desktop } = useDesktopAccess();
  const accessibility = useAccessibility();
  if (desktop !== null) return <DesktopShortcuts />;
  return (
    <>
      {accessibility.missing && (
        <Section title="Permissions">
          <Row>
            <div data-fix="permissions">
              <AccessibilityAccess />
            </div>
          </Row>
        </Section>
      )}
      <Section
        aside
        title="Dictation"
        hint="Click one, then press new keys"
        tools={<ShortcutPresets align="start" />}
      >
        <Setting
          icon={MicrophoneIcon}
          name="Push-to-talk"
          hint="Hold to talk. Tap Space to keep listening."
        >
          <div data-fix="shortcut" className="max-w-full">
            <ShortcutField action="pushToTalk" name="push-to-talk" several />
          </div>
        </Setting>
        <Setting icon={LockSimpleIcon} name="Hands-free" hint={handsFreeHint}>
          <ShortcutField action="handsFree" name="hands-free" optional several />
        </Setting>
        <Setting icon={MagicWandIcon} name="Edit selection" hint={editHint}>
          <ShortcutField action="editSelection" name="edit selection" optional />
        </Setting>
      </Section>
      <Section title="Last dictation" aside>
        <Setting
          icon={ClipboardTextIcon}
          name="Paste last"
          hint="Paste it again where your cursor is"
        >
          <ShortcutField action="pasteLast" name="paste last" optional />
        </Setting>
        <Setting icon={CopyIcon} name="Copy last" hint="Put it on the clipboard">
          <ShortcutField action="copyLast" name="copy last" optional />
        </Setting>
      </Section>
    </>
  );
}

const actions = [
  { action: "pushToTalk", icon: MicrophoneIcon, name: "Push-to-talk", hint: "Hold, speak, let go" },
  { action: "handsFree", icon: LockSimpleIcon, name: "Hands-free", hint: handsFreeHint },
  { action: "editSelection", icon: MagicWandIcon, name: "Edit selection", hint: editHint },
  {
    action: "cancel",
    icon: XCircleIcon,
    name: "Cancel",
    hint: "Or click the ✕ on the floating bar",
  },
  { action: "pasteLast", icon: ClipboardTextIcon, name: "Paste last", hint: undefined },
  { action: "copyLast", icon: CopyIcon, name: "Copy last", hint: undefined },
] as const;

function DesktopShortcuts() {
  const { desktop, missing, configure } = useDesktopAccess();
  const shortcuts = desktop?.shortcuts ?? {};
  return (
    <>
      {missing !== undefined && (
        <Section title="Permissions">
          <Row>
            <div data-fix="permissions">
              <DesktopAccess />
            </div>
          </Row>
        </Section>
      )}
      {(missing === undefined || missing === "pasting" || missing === "no-pasting") && (
        <Section
          title="Shortcuts"
          hint="Your desktop manages these. Change them in its settings, on Voocl’s page."
          tools={
            desktop?.configurable === true && (
              <Button
                variant="ghost"
                onClick={() => {
                  configure().catch(reportError);
                }}
              >
                Open its settings
              </Button>
            )
          }
        >
          {actions.map(({ action, icon, name, hint }) => {
            const shortcut = shortcuts[action] ?? "";
            return (
              <Setting key={action} icon={icon} name={name} hint={hint}>
                {shortcut === "" ? (
                  <span className="text-sm text-pencil">Not set</span>
                ) : (
                  <Keys shortcut={keys(shortcut)} />
                )}
              </Setting>
            );
          })}
        </Section>
      )}
    </>
  );
}
