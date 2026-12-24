import {
  CloudIcon,
  CoinsIcon,
  type Icon,
  LaptopIcon,
  MicrophoneIcon,
  PenNibIcon,
  ShieldCheckIcon,
} from "@phosphor-icons/react";
import { ChoiceCard, Pill } from "@/components/choice-card";
import { card } from "@/components/page";
import { type KeyDraft, ModeNeeds } from "@/components/settings/mode-needs";
import { ModelDownload } from "@/components/settings/model-download";
import { RadioGroup } from "@/components/ui/radio-group";
import { Mode, useSettings } from "@/hooks/use-settings";
import { modeNames } from "@/lib/names";
import { reportError } from "@/lib/report-error";

const modes = [
  {
    mode: Mode.ModeOpenAI,
    icon: CloudIcon,
    does: "Fastest, best cleanup",
    speech: "Speech goes to OpenAI",
    cleanup: "OpenAI cleans up the text",
    cost: "Usually under $1 a month",
    model: false,
  },
  {
    mode: Mode.ModeClaude,
    // Speech stays here, protected; only the text goes out to be cleaned up.
    icon: ShieldCheckIcon,
    does: "Private speech, smart cleanup",
    speech: "Speech stays on this computer",
    cleanup: "Claude cleans up the text",
    cost: "Usually under $1 a month",
    model: true,
  },
  {
    mode: Mode.ModeLocal,
    icon: LaptopIcon,
    does: "Nothing leaves this computer",
    speech: "Speech stays on this computer",
    cleanup: "Fixed rules clean up the text",
    cost: "Free, works offline",
    model: true,
  },
] as const;

type ModePickerProps = {
  /** In the setup: the key is typed here and saved by Continue. */
  keyDraft?: KeyDraft;
};

/**
 * Chooses who turns speech into text. The modes stand side by side with the
 * same three facts each, to compare: where the speech goes, who cleans up the
 * text and what it costs. Under them, what the chosen one needs: its key, and
 * the speech model for the modes that use it.
 */
export function ModePicker({ keyDraft }: ModePickerProps) {
  const { settings, update } = useSettings();
  const chosen = modes.find(({ mode }) => mode === settings.mode);
  const hasKey = settings.mode !== Mode.ModeLocal;
  return (
    <>
      <RadioGroup
        aria-label="Mode"
        value={settings.mode}
        className="grid gap-3 @2xl:grid-cols-3"
        onValueChange={(value) => {
          const picked = modes.find((m) => (m.mode as string) === value);
          if (picked) update({ mode: picked.mode }).catch(reportError);
        }}
      >
        {modes.map(({ mode, icon, does, speech, cleanup, cost }) => (
          <ChoiceCard
            key={mode}
            value={mode}
            chosen={settings.mode === mode}
            icon={icon}
            title={modeNames[mode]}
            badge={mode === Mode.ModeOpenAI && <Pill>Recommended</Pill>}
            does={does}
          >
            <span className="grid gap-2 text-sm">
              <Fact icon={MicrophoneIcon}>{speech}</Fact>
              <Fact icon={PenNibIcon}>{cleanup}</Fact>
              <Fact icon={CoinsIcon}>{cost}</Fact>
            </span>
          </ChoiceCard>
        ))}
      </RadioGroup>
      {chosen !== undefined && (
        <section
          aria-label={`What ${modeNames[chosen.mode]} needs`}
          className={`${card} mt-3 divide-y divide-rule px-5`}
        >
          {hasKey && (
            <div className="py-4">
              <ModeNeeds mode={chosen.mode} keyDraft={keyDraft} />
            </div>
          )}
          {chosen.model && (
            <div className="py-3.5">
              <ModelDownload />
            </div>
          )}
        </section>
      )}
    </>
  );
}

function Fact({ icon: Icon, children }: { icon: Icon; children: string }) {
  return (
    <span className="flex items-start gap-2 leading-5">
      <Icon className="mt-0.5 size-4 shrink-0 text-pencil" aria-hidden="true" />
      {children}
    </span>
  );
}
