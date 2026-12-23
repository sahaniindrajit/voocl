import { Cloud, Laptop, MessageSquareText } from "lucide-react";
import { Pill, RadioCard } from "@/components/radio-card";
import { type KeyDraft, ModeNeeds } from "@/components/settings/mode-needs";
import { RadioGroup } from "@/components/ui/radio-group";
import { Mode, useSettings } from "@/hooks/use-settings";
import { modeNames } from "@/lib/names";
import { reportError } from "@/lib/report-error";

const modes = [
  {
    mode: Mode.ModeOpenAI,
    icon: Cloud,
    does: "Fastest, best cleanup",
    detail: "Typical use costs under $1 a month, billed by OpenAI",
  },
  {
    mode: Mode.ModeClaude,
    icon: MessageSquareText,
    does: "Speech stays on this computer; only text goes to Claude",
    detail: "Typical use costs under $1 a month, billed by Anthropic",
  },
  {
    mode: Mode.ModeLocal,
    icon: Laptop,
    does: "Fully offline, free",
    detail: "English only",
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
      {modes.map(({ mode, icon, does, detail }) => (
        <RadioCard
          key={mode}
          value={mode}
          chosen={settings.mode === mode}
          icon={icon}
          title={modeNames[mode]}
          badge={mode === Mode.ModeOpenAI && <Pill>Recommended</Pill>}
          does={does}
          detail={<span className="-mt-1.5 block text-sm text-pencil">{detail}</span>}
        >
          <ModeNeeds mode={mode} keyDraft={keyDraft} />
        </RadioCard>
      ))}
    </RadioGroup>
  );
}
