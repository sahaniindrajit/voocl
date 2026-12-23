import { Cloud, Laptop, ShieldCheck } from "lucide-react";
import { Pill, RadioCard } from "@/components/radio-card";
import { type KeyDraft, ModeNeeds } from "@/components/settings/mode-needs";
import { ModelDownload } from "@/components/settings/model-download";
import { RadioGroup } from "@/components/ui/radio-group";
import { useModel } from "@/hooks/use-model";
import { Mode, useSettings } from "@/hooks/use-settings";
import { megabytes } from "@/lib/format";
import { modeNames } from "@/lib/names";
import { reportError } from "@/lib/report-error";

const modes = [
  {
    mode: Mode.ModeOpenAI,
    icon: Cloud,
    does: "Fastest, best cleanup",
    detail: "Usually under $1 a month, billed by OpenAI",
    download: false,
  },
  {
    mode: Mode.ModeClaude,
    // Speech stays here, protected; only the text goes out to be cleaned up.
    icon: ShieldCheck,
    does: "Speech stays on this computer; only text goes to Claude",
    detail: "Usually under $1 a month",
    download: true,
  },
  {
    mode: Mode.ModeLocal,
    icon: Laptop,
    does: "Nothing leaves this computer",
    detail: "Free, offline, English only",
    download: true,
  },
] as const;

type ModePickerProps = {
  /** In the setup: the key is typed here and saved by Continue. */
  keyDraft?: KeyDraft;
};

/**
 * Chooses who turns speech into text. Every card has its title, what it does
 * and what it costs; the chosen one adds what it still needs under dividers:
 * the key, and the speech model for the modes that use it.
 */
export function ModePicker({ keyDraft }: ModePickerProps) {
  const { settings, update } = useSettings();
  const { status } = useModel();
  // The speech model's size, until it's known the one Voocl ships with.
  const size = status === undefined ? "670" : megabytes(status.total);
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
      {modes.map(({ mode, icon, does, detail, download }) => (
        <RadioCard
          key={mode}
          compact
          value={mode}
          chosen={settings.mode === mode}
          icon={icon}
          title={modeNames[mode]}
          badge={mode === Mode.ModeOpenAI && <Pill>Recommended</Pill>}
          does={does}
          detail={
            <span className="-mt-1.5 block truncate text-sm text-pencil">
              {detail}
              {download && ` · ${size} MB download`}
            </span>
          }
          footer={download && <ModelDownload />}
        >
          {mode !== Mode.ModeLocal && <ModeNeeds mode={mode} keyDraft={keyDraft} />}
        </RadioCard>
      ))}
    </RadioGroup>
  );
}
