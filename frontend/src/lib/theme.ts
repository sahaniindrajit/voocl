import { Theme } from "@bindings/internal/settings";

/**
 * Shows the window in a theme. The system's choice needs nothing: the styles
 * follow it by themselves, also when it changes while the window is open.
 */
export function showTheme(theme: Theme, root: HTMLElement = document.documentElement): void {
  if (theme === Theme.ThemeLight || theme === Theme.ThemeDark) root.dataset.theme = theme;
  else delete root.dataset.theme;
}
