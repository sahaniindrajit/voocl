import { chosenCard } from "@/components/page";
import { type KeyDraft, ModeNeeds } from "@/components/settings/mode-needs";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Mode, useSettings } from "@/hooks/use-settings";
import { modeNames } from "@/lib/names";
import { reportError } from "@/lib/report-error";

const modes = [
  {
    mode: Mode.ModeOpenAI,
    does: "The fastest, with the best cleanup. Your speech goes to OpenAI.",
    cost: "Typical use costs under $1 a month, billed by OpenAI.",
  },
  {
    mode: Mode.ModeClaude,
    does: "Speech is written down on this computer. Only the text goes to Claude.",
    cost: "Typical use costs under $1 a month, billed by Anthropic.",
  },
  {
    mode: Mode.ModeLocal,
    does: "Free and offline: nothing leaves this computer. English only.",
    cost: undefined,
  },
] as const;

type ModePickerProps = {
  /** In the setup: the key is typed here and saved by Continue. */
  keyDraft?: KeyDraft;
};

/** Chooses who turns speech into text. The chosen mode shows what it still needs. */
export function ModePicker({ keyDraft }: ModePickerProps) {
  const { settings, update } = useSettings();
  return (
    <RadioGroup
      aria-label="Mode"
      value={settings.mode}
      className="grid gap-2.5"
      onValueChange={(value) => {
        const picked = modes.find((m) => (m.mode as string) === value);
        if (picked) update({ mode: picked.mode }).catch(reportError);
      }}
    >
      {modes.map(({ mode, does, cost }) => {
        const chosen = settings.mode === mode;
        return (
          <div
            key={mode}
            className={`rounded-lg border transition-[border-color,background-color,box-shadow] ${
              chosen ? chosenCard : "border-rule bg-paper hover:border-control"
            }`}
          >
            <label className="flex gap-3.5 px-4 py-3.5">
              <RadioGroupItem value={mode} className="mt-[3px]" />
              <span className="min-w-0 flex-1">
                <span className="flex items-baseline gap-2.5">
                  <span className="font-semibold">{modeNames[mode]}</span>
                  {mode === Mode.ModeOpenAI && (
                    <span className="text-sm font-medium text-link">Recommended</span>
                  )}
                </span>
                <span className="mt-0.5 block text-sm text-pencil">{does}</span>
                {cost !== undefined && <span className="block text-sm text-pencil">{cost}</span>}
              </span>
            </label>
            {chosen && (
              <div className="border-t border-leaf/20 px-4 pt-3.5 pb-3 pl-12">
                <ModeNeeds mode={mode} keyDraft={keyDraft} />
              </div>
            )}
          </div>
        );
      })}
    </RadioGroup>
  );
}
