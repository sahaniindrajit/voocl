import { useSyncExternalStore } from "react";
import { Theme, useSettings } from "@/hooks/use-settings";

const query = () =>
  typeof window.matchMedia === "function"
    ? window.matchMedia("(prefers-color-scheme: dark)")
    : undefined;

const subscribe = (changed: () => void) => {
  const system = query();
  system?.addEventListener("change", changed);
  return () => {
    system?.removeEventListener("change", changed);
  };
};
const systemIsDark = () => query()?.matches ?? false;

/** Whether the window is dark now: the settings' choice, or the system's. */
export function useDark(): boolean {
  const { settings } = useSettings();
  const system = useSyncExternalStore(subscribe, systemIsDark);
  return settings.theme === Theme.ThemeSystem ? system : settings.theme === Theme.ThemeDark;
}
