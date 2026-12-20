import { Input } from "@/components/ui/input";
import { Mode, type Settings, useSettings } from "@/hooks/use-settings";
import { reportError } from "@/lib/report-error";

type ModelKey = keyof Settings["models"];

const fields: { mode: Mode; key: ModelKey; name: string }[] = [
  { mode: Mode.ModeOpenAI, key: "openaiTranscribe", name: "Transcription" },
  { mode: Mode.ModeOpenAI, key: "openaiCleanup", name: "Cleanup" },
  { mode: Mode.ModeClaude, key: "anthropicCleanup", name: "Cleanup" },
];

/** The provider's models used in the current mode. */
export function ModelNames() {
  const { settings, update } = useSettings();
  return (
    <div className="space-y-2">
      {fields
        .filter((f) => f.mode === settings.mode)
        .map(({ key, name }) => (
          <label key={key} className="flex items-baseline gap-4">
            <span className="w-28 shrink-0 text-pencil">{name}</span>
            <Input
              // A new value from outside, such as the default, replaces the text.
              key={settings.models[key]}
              defaultValue={settings.models[key]}
              spellCheck={false}
              onBlur={(e) => {
                const value = e.target.value.trim();
                if (value === settings.models[key]) return;
                update({ models: { ...settings.models, [key]: value } }).catch(reportError);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") e.currentTarget.blur();
              }}
            />
          </label>
        ))}
    </div>
  );
}
