import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { ModeNeeds } from "@/components/settings/mode-needs";
import { Mode, useSettings } from "@/hooks/use-settings";
import { modeNames } from "@/lib/names";
import { reportError } from "@/lib/report-error";

const modes = [
  {
    mode: Mode.ModeOpenAI,
    tags: ["Fastest", "Best cleanup"],
    does: "Your speech goes to OpenAI, which writes it down and tidies it up.",
  },
  {
    mode: Mode.ModeClaude,
    tags: ["Speech stays here"],
    does: "Speech is written down on this computer. Only the text goes to Claude.",
  },
  {
    mode: Mode.ModeLocal,
    tags: ["Free", "Offline"],
    does: "Nothing leaves this computer. English only, with filler words taken out.",
  },
] as const;

/** Chooses who turns speech into text. The chosen mode shows what it still needs. */
export function ModePicker() {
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
      {modes.map(({ mode, tags, does }) => {
        const chosen = settings.mode === mode;
        return (
          <div
            key={mode}
            className={`rounded-lg border transition-[border-color,background-color,box-shadow] ${
              chosen
                ? "border-leaf bg-[color-mix(in_oklch,var(--leaf)_4%,var(--paper))] shadow-[0_0_0_0.5px_var(--leaf)]"
                : "border-rule bg-paper hover:border-control"
            }`}
          >
            <label className="flex gap-3.5 px-4 py-3.5">
              <RadioGroupItem value={mode} className="mt-[3px]" />
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="font-semibold">{modeNames[mode]}</span>
                  {mode === Mode.ModeOpenAI && (
                    <span className="rounded-sm bg-leaf/12 px-1.5 py-px text-xs font-semibold text-link">
                      Recommended
                    </span>
                  )}
                  <span className="ml-auto flex gap-1.5">
                    {tags.map((tag) => (
                      <span
                        key={tag}
                        className="rounded-sm bg-wash px-1.5 py-px text-xs font-medium text-pencil"
                      >
                        {tag}
                      </span>
                    ))}
                  </span>
                </span>
                <span className="mt-0.5 block text-sm text-pencil">{does}</span>
              </span>
            </label>
            {chosen && (
              <div className="border-t border-leaf/20 px-4 pt-3.5 pb-3 pl-12">
                <ModeNeeds mode={mode} />
              </div>
            )}
          </div>
        );
      })}
    </RadioGroup>
  );
}
