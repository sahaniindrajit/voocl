import { KeyField } from "@/components/settings/key-field";
import { ModelDownload } from "@/components/settings/model-download";
import { Setting } from "@/components/settings/setting";
import { Account, Mode, useSettings } from "@/hooks/use-settings";

/** What the current mode needs to work: keys and the local model. */
export function ModeNeeds() {
  const { mode } = useSettings().settings;
  return (
    <>
      {mode === Mode.ModeOpenAI && (
        <Setting name="OpenAI key">
          <KeyField key={Account.OpenAI} account={Account.OpenAI} />
        </Setting>
      )}
      {mode === Mode.ModeClaude && (
        <Setting name="Anthropic key">
          <KeyField key={Account.Anthropic} account={Account.Anthropic} />
        </Setting>
      )}
      {mode !== Mode.ModeOpenAI && (
        <Setting name="Speech model">
          <ModelDownload />
        </Setting>
      )}
    </>
  );
}
