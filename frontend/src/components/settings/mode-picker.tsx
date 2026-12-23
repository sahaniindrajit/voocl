import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Mode, useSettings } from "@/hooks/use-settings";
import { modeNames } from "@/lib/names";
import { reportError } from "@/lib/report-error";

const modes = [
  {
    mode: Mode.ModeOpenAI,
    does: "Your speech goes to OpenAI, which writes it down and cleans it up. Fastest. Needs an OpenAI key.",
  },
  {
    mode: Mode.ModeClaude,
    does: "Your speech stays on this computer. Only the text goes to Claude for cleanup. Needs an Anthropic key.",
  },
  {
    mode: Mode.ModeLocal,
    does: "Nothing leaves this computer. Free and English only. Takes out filler words.",
  },
] as const;

/** Chooses who turns speech into text. */
export function ModePicker() {
  const { settings, update } = useSettings();
  return (
    <RadioGroup
      aria-label="Mode"
      value={settings.mode}
      className="grid gap-2"
      onValueChange={(value) => {
        const picked = modes.find((m) => (m.mode as string) === value);
        if (picked) update({ mode: picked.mode }).catch(reportError);
      }}
    >
      {modes.map(({ mode, does }) => (
        <label
          key={mode}
          className={`flex gap-3 rounded-xl border px-4 py-3 transition-colors ${
            settings.mode === mode
              ? "border-leaf bg-leaf/8 ring-1 ring-leaf"
              : "border-rule hover:border-line"
          }`}
        >
          <RadioGroupItem value={mode} className="mt-0.5" />
          <span>
            <span className="block font-semibold">{modeNames[mode]}</span>
            <span className="block text-sm text-pencil">{does}</span>
          </span>
        </label>
      ))}
    </RadioGroup>
  );
}
