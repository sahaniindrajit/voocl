import { CheckIcon } from "@phosphor-icons/react";
import { LevelWave } from "@/components/level-meter";
import { MicrophoneSelect } from "@/components/settings/microphone-picker";
import { type StepNav, StepFrame } from "@/components/setup/step-frame";
import { Disclosure } from "@/components/ui/disclosure";
import { useEnter } from "@/hooks/use-enter";
import { useAfter } from "@/hooks/use-after";
import { useMicrophoneLevel, useMicrophones } from "@/hooks/use-microphones";
import { useSettings } from "@/hooks/use-settings";
import { isMac, isWindows } from "@/lib/platform";

/** Before Voocl hears anything: the system may ask first. */
const askNote = isMac
  ? "macOS may ask to allow the microphone"
  : isWindows
    ? "Windows may ask to allow the microphone"
    : undefined;

/** After this long without a voice, the help opens by itself. */
const silentFor = 6000;

/**
 * The microphone step: the device to use, the live sound as the main thing,
 * and help last. Once Voocl heard the user, the bar says Enter goes on.
 */
export function MicrophoneStep({ nav }: { nav: StepNav }) {
  const { settings } = useSettings();
  const { error: listError } = useMicrophones();
  const { recent, heard, error: testError } = useMicrophoneLevel(settings.microphoneId, true);
  const error = listError ?? testError;
  const silent = useAfter(!heard, silentFor, settings.microphoneId);
  useEnter(heard, nav.onNext);

  return (
    <StepFrame
      nav={nav}
      title="Say something"
      intro="Check that Voocl hears you. Any sentence will do."
      note={heard ? "Press Enter to continue" : askNote}
      primary={{ label: "Continue", onClick: nav.onNext, pulse: heard }}
    >
      <label className="mb-5 block max-w-md">
        <span className="mb-1.5 block text-sm font-medium text-pencil">Microphone</span>
        <MicrophoneSelect className="h-10" />
      </label>
      <div className="rounded-lg bg-stage">
        <div
          data-theme="dark"
          data-stage=""
          className="flex h-60 flex-col px-6 pb-5 text-ink short:h-46 tall:h-80"
        >
          <div className="flex flex-1 items-center">
            <LevelWave recent={recent} />
          </div>
          <div className="flex min-h-6 items-end text-base">
            {error !== undefined ? (
              <p role="alert" className="text-sm text-live">
                {error}
              </p>
            ) : (
              <p role="status" className="flex items-center gap-2 font-medium">
                {heard ? (
                  <span className="flex animate-pop items-center gap-2 text-ok">
                    <span className="grid size-5 place-items-center rounded-full bg-ok text-on-leaf">
                      <CheckIcon className="size-3.5" weight="bold" aria-hidden="true" />
                    </span>
                    We hear you
                  </span>
                ) : (
                  <span className="text-pencil">
                    {silent ? "We can’t hear you yet" : "Listening…"}
                  </span>
                )}
              </p>
            )}
          </div>
        </div>
      </div>
      {/* Help comes last, right under the sound it's about. */}
      {!heard && (
        <Disclosure
          label="Voocl can’t hear you?"
          suggested={silent}
          className="mt-3"
          contentClassName="mt-1 max-w-[60ch] text-sm text-pencil"
        >
          Pick another microphone above, and check that it isn’t muted. On Windows, open Settings,
          Privacy &amp; security, Microphone, and allow desktop apps to use it.
        </Disclosure>
      )}
    </StepFrame>
  );
}
