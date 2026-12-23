import { KeyField } from "@/components/settings/key-field";
import { ModelDownload } from "@/components/settings/model-download";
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

/** What a mode needs to work: a key, the local model, or both. */
export function ModeNeeds({ mode, keyDraft }: { mode: Mode; keyDraft?: KeyDraft }) {
  return (
    <div className="space-y-5">
      {mode === Mode.ModeOpenAI && (
        <KeyField key={Account.OpenAI} account={Account.OpenAI} draft={keyDraft} />
      )}
      {mode === Mode.ModeClaude && (
        <KeyField key={Account.Anthropic} account={Account.Anthropic} draft={keyDraft} />
      )}
      {mode !== Mode.ModeOpenAI && <ModelDownload />}
    </div>
  );
}
