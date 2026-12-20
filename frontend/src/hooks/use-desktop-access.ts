import { useState } from "react";
import { DesktopStatus } from "@bindings/internal/hotkey";
import { Permission } from "@bindings/internal/paste";
import { Settings } from "@bindings/services";
import { useSettings } from "./use-settings";

/** What the user still has to allow or can't have. */
export type Missing = "everything" | "shortcuts" | "pasting" | "no-shortcuts" | "no-pasting";

/** What the user's desktop allows, where it decides about shortcuts and pasting. */
export function useDesktopAccess() {
  const { desktop } = useSettings();
  const [asking, setAsking] = useState(false);

  let missing: Missing | undefined;
  if (desktop === null) missing = undefined;
  else if (desktop.status === DesktopStatus.DesktopMissing) missing = "no-shortcuts";
  else if (desktop.status === DesktopStatus.DesktopDeclined) missing = "shortcuts";
  else if (desktop.status !== DesktopStatus.DesktopReady) missing = "everything";
  else if (desktop.pasting === Permission.PermissionMissing) missing = "no-pasting";
  else if (desktop.pasting !== Permission.PermissionGranted) missing = "pasting";

  return {
    desktop,
    missing,
    /** Whether asking the user can change that. */
    canAsk: missing !== undefined && missing !== "no-shortcuts" && missing !== "no-pasting",
    /** Whether the desktop is showing a question. */
    asking: asking || desktop?.status === DesktopStatus.DesktopAsking,
    /** Makes the desktop ask. Resolves when the user has answered. */
    ask: async () => {
      setAsking(true);
      try {
        await Settings.AskDesktop();
      } finally {
        setAsking(false);
      }
    },
    /** Opens the desktop's settings for Voocl's shortcuts. */
    configure: () => Settings.ConfigureShortcuts(),
  };
}
