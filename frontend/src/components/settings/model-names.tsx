import { Setting } from "@/components/settings/setting";
import { Input } from "@/components/ui/input";
import { Mode, type Settings, useSettings } from "@/hooks/use-settings";
import { reportError } from "@/lib/report-error";

type ModelKey = keyof Settings["models"];

const fields: { mode: Mode; key: ModelKey; name: string; hint: string }[] = [
  {
    mode: Mode.ModeOpenAI,
    key: "openaiTranscribe",
    name: "Transcription model",
    hint: "Turns speech into text. Empty uses the default.",
  },
  {
    mode: Mode.ModeOpenAI,
    key: "openaiCleanup",
    name: "Cleanup model",
    hint: "Tidies up the text. Empty uses the default.",
  },
  {
    mode: Mode.ModeClaude,
    key: "anthropicCleanup",
    name: "Cleanup model",
    hint: "Tidies up the text. Empty uses the default.",
  },
];

/**
 * The provider's models used in the current mode, one setting each. A model
 * that's the default shows as an empty field with the default as its
 * placeholder, as the hint says.
 */
export function ModelNames() {
  const { settings, defaultModels, update } = useSettings();
  return fields
    .filter((f) => f.mode === settings.mode)
    .map(({ key, name, hint }) => {
      const fallback = defaultModels[key];
      const value = settings.models[key];
      return (
        <Setting key={key} name={name} hint={hint}>
          <Input
            // A new value from outside, such as the default, replaces the text.
            key={value}
            aria-label={name}
            defaultValue={value === fallback ? "" : value}
            placeholder={fallback}
            spellCheck={false}
            className="h-8 w-60 max-w-full text-md"
            onBlur={(e) => {
              const typed = e.target.value.trim();
              if ((typed === "" ? fallback : typed) === value) return;
              update({ models: { ...settings.models, [key]: typed } }).catch(reportError);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") e.currentTarget.blur();
            }}
          />
        </Setting>
      );
    });
}
