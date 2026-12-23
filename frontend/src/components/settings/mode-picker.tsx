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
    detail: "Usually under $1 a month, billed by Anthropic",
    download: true,
  },
  {
    mode: Mode.ModeLocal,
    icon: Laptop,
    does: "Fully offline, free",
    detail: "English only",
    download: true,
  },
] as const;

type ModePickerProps = {
  /** In the setup: the key is typed here and saved by Continue. */
  keyDraft?: KeyDraft;
};

/**
 * Chooses who turns speech into text. The cards not chosen show only their
 * title and one line, so all three and the chosen one's key fit at once; the
 * speech model, when the mode needs it, is a row under them.
 */
export function ModePicker({ keyDraft }: ModePickerProps) {
  const { settings, update } = useSettings();
  const { status } = useModel();
  // The speech model's size, until it's known the one Voocl ships with.
  const size = status === undefined ? "670" : megabytes(status.total);
  return (
    <>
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
              <span className="-mt-1.5 block text-sm text-pencil">
                {detail}
                {download && ` · ${size} MB download`}
              </span>
            }
          >
            {mode !== Mode.ModeLocal && <ModeNeeds mode={mode} keyDraft={keyDraft} />}
          </RadioCard>
        ))}
      </RadioGroup>
      {settings.mode !== Mode.ModeOpenAI && (
        <div className="mt-2.5 rounded-lg border border-rule bg-paper px-5 py-3 shadow-card">
          <ModelDownload />
        </div>
      )}
    </>
  );
}
