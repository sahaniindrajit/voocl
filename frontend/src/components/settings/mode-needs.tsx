import { KeyField } from "@/components/settings/key-field";
import { ModelDownload } from "@/components/settings/model-download";
import { Account, Mode } from "@/hooks/use-settings";

/** What a mode needs to work: a key, the local model, or both. */
export function ModeNeeds({ mode }: { mode: Mode }) {
  return (
    <div className="space-y-3">
      {mode === Mode.ModeOpenAI && <KeyField key={Account.OpenAI} account={Account.OpenAI} />}
      {mode === Mode.ModeClaude && <KeyField key={Account.Anthropic} account={Account.Anthropic} />}
      {mode !== Mode.ModeOpenAI && <ModelDownload />}
    </div>
  );
}
