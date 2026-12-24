import { useLayoutEffect } from "react";
import { useSettings } from "@/hooks/use-settings";
import { showTheme } from "@/lib/theme";

/** Shows the window in the theme from the settings, before anything is drawn. */
export function useTheme(): void {
  const { settings } = useSettings();
  useLayoutEffect(() => {
    showTheme(settings.theme);
  }, [settings.theme]);
}
