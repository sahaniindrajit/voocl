import { Mode, useSettings } from "./use-settings";

/** The provider whose key the chosen mode still needs, such as "OpenAI", or undefined. */
export function useMissingKey(): string | undefined {
  const { settings, hasOpenaiKey, hasAnthropicKey } = useSettings();
  if (settings.mode === Mode.ModeOpenAI && !hasOpenaiKey) return "OpenAI";
  if (settings.mode === Mode.ModeClaude && !hasAnthropicKey) return "Anthropic";
  return undefined;
}
