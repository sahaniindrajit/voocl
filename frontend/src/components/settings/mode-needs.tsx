import { KeyField } from "@/components/settings/key-field";
import { Account, Mode } from "@/hooks/use-settings";

/** A key being typed in the setup, which Continue saves. */
export type KeyDraft = {
  value: string;
  onChange: (value: string) => void;
  /** Why saving it failed. */
  error: string | undefined;
  /** While the provider checks it, and once it said it works. */
  check?: "checking" | "works";
  /** Enter in the field: the same as Continue. */
  onSubmit: () => void;
};

/**
 * The key a mode needs, inside its card. The speech model, which two modes
 * share, has its own row under the cards.
 */
export function ModeNeeds({ mode, keyDraft }: { mode: Mode; keyDraft?: KeyDraft }) {
  if (mode === Mode.ModeOpenAI)
    return <KeyField key={Account.OpenAI} account={Account.OpenAI} draft={keyDraft} />;
  if (mode === Mode.ModeClaude)
    return <KeyField key={Account.Anthropic} account={Account.Anthropic} draft={keyDraft} />;
  return null;
}
