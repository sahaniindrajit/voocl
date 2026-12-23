import { KeyField } from "@/components/settings/key-field";
import { Account, Mode } from "@/hooks/use-settings";

/**
 * A key being typed in the setup. As in the settings, a pasted key is checked
 * and saved at once; a typed one when Enter or Continue is pressed.
 */
export type KeyDraft = {
  value: string;
  onChange: (value: string) => void;
  /** Why saving it failed. */
  error: string | undefined;
  /** While the provider checks it, and once it's saved. */
  check?: "checking" | "saved";
  /** Enter in the field: the same as Continue. */
  onSubmit: () => void;
  /** A key was pasted: check and save it now. */
  onPaste: (key: string) => void;
};

/**
 * The key a mode needs, inside its card.
 */
export function ModeNeeds({ mode, keyDraft }: { mode: Mode; keyDraft?: KeyDraft }) {
  if (mode === Mode.ModeOpenAI)
    return <KeyField key={Account.OpenAI} account={Account.OpenAI} draft={keyDraft} />;
  if (mode === Mode.ModeClaude)
    return <KeyField key={Account.Anthropic} account={Account.Anthropic} draft={keyDraft} />;
  return null;
}
