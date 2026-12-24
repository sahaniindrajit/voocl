import { LaptopIcon } from "@phosphor-icons/react";
import { useEffect, useRef } from "react";
import { BrandLogo } from "@/components/app-icon";
import { ChoiceRow } from "@/components/choice-row";
import { choices, panel } from "@/components/page";
import { type KeyDraft, ModeNeeds } from "@/components/settings/mode-needs";
import { ModelDownload } from "@/components/settings/model-download";
import { RadioGroup } from "@/components/ui/radio-group";
import { Mode, useSettings } from "@/hooks/use-settings";
import { modeNames } from "@/lib/names";
import { reportError } from "@/lib/report-error";

const modelDownload = "670 MB";

const modes = [
  {
    mode: Mode.ModeOpenAI,
    logo: { logo: "openai", mono: true },
    does: "Fastest, best cleanup",
    speech: "Sent to OpenAI",
    cleanup: "Text sent to OpenAI",
    cost: "Under $1 a month",
    download: "None",
    model: false,
  },
  {
    mode: Mode.ModeClaude,
    logo: { logo: "claude" },
    does: "Private speech, AI cleanup",
    speech: "Stays here",
    cleanup: "Text sent to Claude",
    cost: "Under $1 a month",
    download: modelDownload,
    model: true,
  },
  {
    mode: Mode.ModeLocal,
    logo: undefined,
    does: "Nothing leaves this computer",
    speech: "Stays here",
    cleanup: "Stays here, no AI",
    cost: "Free",
    download: modelDownload,
    model: true,
  },
] as const;

/** What the modes are compared by: the names of the cells. */
const facts = [
  ["speech", "Your speech"],
  ["cleanup", "Cleanup"],
  ["cost", "Usual cost"],
  ["download", "Download"],
] as const;

/** The radio, the mode and a column for each fact; without room, the facts go under the mode. */
const columns =
  "grid grid-cols-[1.125rem_minmax(0,1fr)_minmax(0,1fr)] gap-x-3.5 gap-y-1 @2xl:grid-cols-[1.125rem_minmax(0,11.75rem)_minmax(0,0.85fr)_minmax(0,1.1fr)_minmax(0,1fr)_4.25rem]";

type ModePickerProps = {
  /** In the setup: the key is typed here and saved by Continue. */
  keyDraft?: KeyDraft;
};

/**
 * Chooses who turns speech into text. The modes are the lines of a table with
 * the same four facts each, to compare: where the speech goes, who cleans up the
 * text, what it costs and what it downloads. Under them, what the chosen one needs: its key, and
 * the speech model for the modes that use it.
 */
export function ModePicker({ keyDraft }: ModePickerProps) {
  const { settings, update } = useSettings();
  const chosen = modes.find(({ mode }) => mode === settings.mode);
  const hasKey = settings.mode !== Mode.ModeLocal;
  // In a small window, what the picked mode needs can be out of sight: it comes into view.
  const needs = useRef<HTMLElement>(null);
  const shown = useRef(settings.mode);
  useEffect(() => {
    if (shown.current === settings.mode) return;
    shown.current = settings.mode;
    needs.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [settings.mode]);
  return (
    <>
      <RadioGroup
        aria-label="Mode"
        value={settings.mode}
        className={choices}
        onValueChange={(value) => {
          const picked = modes.find((m) => (m.mode as string) === value);
          if (picked) update({ mode: picked.mode }).catch(reportError);
        }}
      >
        <div
          aria-hidden="true"
          className={`${columns} h-9 items-center px-3 text-sm font-medium text-pencil @max-2xl:hidden`}
        >
          {facts.map(([key, name], i) => (
            <span key={key} className={i === 0 ? "col-start-3" : ""}>
              {name}
            </span>
          ))}
        </div>
        {modes.map(({ mode, logo, does, ...rest }) => (
          <ChoiceRow
            key={mode}
            value={mode}
            chosen={settings.mode === mode}
            columns={columns}
            title={
              <>
                {logo === undefined ? (
                  <LaptopIcon className="size-4.5" aria-hidden="true" />
                ) : (
                  <BrandLogo {...logo} className="size-4.5" />
                )}
                {modeNames[mode]}
              </>
            }
            does={does}
          >
            {/* In columns with the headings over them; in a narrow window, two and two. */}
            <span className="grid grid-cols-2 gap-x-4 gap-y-0.5 @max-2xl:col-span-2 @max-2xl:col-start-2 @max-2xl:mt-1 @max-md:grid-cols-1 @2xl:contents">
              {facts.map(([key, name]) => (
                <span key={key} className="text-md">
                  <span className="text-pencil @2xl:sr-only">{name}: </span>
                  {rest[key]}
                </span>
              ))}
            </span>
          </ChoiceRow>
        ))}
      </RadioGroup>
      {chosen !== undefined && (
        <section
          ref={needs}
          aria-label={`What ${modeNames[chosen.mode]} needs`}
          className={`${panel} mt-3 scroll-my-6 divide-y divide-outline/70`}
        >
          {hasKey && (
            <div className="py-3">
              <ModeNeeds mode={chosen.mode} keyDraft={keyDraft} />
            </div>
          )}
          {chosen.model && (
            <div className="py-3">
              <ModelDownload />
            </div>
          )}
        </section>
      )}
    </>
  );
}
