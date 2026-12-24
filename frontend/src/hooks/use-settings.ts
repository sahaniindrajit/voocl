import { createContext, use } from "react";
import type { Account } from "@bindings/internal/keystore";
import type { Settings } from "@bindings/internal/settings";
import type { SettingsState } from "@bindings/services";

export { Account } from "@bindings/internal/keystore";
export { Mode, Style, Theme } from "@bindings/internal/settings";
export type { Settings, SettingsState };

export type SettingsContextValue = SettingsState & {
  /** Saves changes. Rejects with a message for the user, and nothing changes. */
  update: (changes: Partial<Settings>) => Promise<void>;
  applyShortcutPreset: (preset: "voocl" | "wispr") => Promise<void>;
  /** Checks the key with the provider and saves it. */
  saveKey: (account: Account, key: string) => Promise<void>;
  deleteKey: (account: Account) => Promise<void>;
};

export const SettingsContext = createContext<SettingsContextValue | null>(null);

/** The settings, which API keys are saved, and functions to change them. */
export function useSettings(): SettingsContextValue {
  const value = use(SettingsContext);
  if (value === null) throw new Error("useSettings needs a SettingsProvider");
  return value;
}
