import { useState } from "react";
import { Permission } from "@bindings/internal/paste";
import { Settings } from "@bindings/services";
import { useSettings } from "./use-settings";

/** Accessibility on macOS, which Voocl needs for its shortcuts and to paste. */
export function useAccessibility() {
  const { accessibility } = useSettings();
  const [asking, setAsking] = useState(false);
  return {
    /** Whether the user still has to allow it. False on other systems. */
    missing:
      accessibility !== Permission.PermissionNone && accessibility !== Permission.PermissionGranted,
    asking,
    /** Opens System Settings. Resolves once it's allowed, or after a while. */
    ask: async () => {
      setAsking(true);
      try {
        await Settings.AskAccessibility();
      } finally {
        setAsking(false);
      }
    },
  };
}
