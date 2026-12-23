import { Check, ChevronRight } from "lucide-react";
import { Collapsible } from "radix-ui";
import { LevelWave } from "@/components/level-meter";
import { MicrophoneSelect } from "@/components/settings/microphone-picker";
import { useMicrophoneLevel, useMicrophones } from "@/hooks/use-microphones";
import { useSettings } from "@/hooks/use-settings";

/** The microphone step: the live sound as the main thing, and the device to use. */
export function MicrophoneCheck() {
  const { settings } = useSettings();
  const { error: listError } = useMicrophones();
  const { recent, heard, error: testError } = useMicrophoneLevel(settings.microphoneId, true);
  const error = listError ?? testError;

  return (
    <div>
      <div
        className={`rounded-lg border bg-paper px-5 pt-5 pb-4 transition-colors duration-300 ${heard ? "border-ok/50" : "border-rule"}`}
      >
        <LevelWave recent={recent} />
        <p
          aria-live="polite"
          className="mt-3 flex h-6 items-center gap-2 text-sm font-medium text-pencil"
        >
          {error !== undefined ? (
            <span role="alert" className="text-live">
              {error}
            </span>
          ) : heard ? (
            <span className="flex animate-pop items-center gap-2 text-ok">
              <span className="grid size-5 place-items-center rounded-full bg-ok text-paper">
                <Check className="size-3.5" strokeWidth={3} aria-hidden="true" />
              </span>
              We hear you
            </span>
          ) : (
            "Listening…"
          )}
        </p>
      </div>
      <label className="mt-6 block">
        <span className="mb-1.5 block text-sm font-medium">Microphone</span>
        <MicrophoneSelect />
      </label>
      <Collapsible.Root className="group/help mt-4">
        <Collapsible.Trigger className="-ml-1 flex h-7 items-center gap-1 rounded-sm px-1 text-sm font-medium text-pencil hover:text-ink">
          <ChevronRight
            className="size-3.5 transition-transform group-data-[state=open]/help:rotate-90"
            aria-hidden="true"
          />
          Can’t hear anything?
        </Collapsible.Trigger>
        <Collapsible.Content className="mt-1 max-w-[60ch] pl-5 text-sm text-pencil">
          Pick another microphone above, and check that it isn’t muted. On Windows, open Settings,
          Privacy &amp; security, Microphone, and allow desktop apps to use it.
        </Collapsible.Content>
      </Collapsible.Root>
    </div>
  );
}
