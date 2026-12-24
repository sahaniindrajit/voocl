import { Check } from "lucide-react";
import { useEffect } from "react";
import { LevelWave } from "@/components/level-meter";
import { MicrophoneSelect } from "@/components/settings/microphone-picker";
import { type StepNav, StepFrame } from "@/components/setup/step-frame";
import { Disclosure } from "@/components/ui/disclosure";
import { useMicrophoneLevel, useMicrophones } from "@/hooks/use-microphones";
import { useSettings } from "@/hooks/use-settings";
import { isMac, isWindows } from "@/lib/platform";

/** Before Voocl hears anything: the system may ask first. */
const askNote = isMac
  ? "macOS may ask to allow the microphone"
  : isWindows
    ? "Windows may ask to allow the microphone"
    : undefined;

/**
 * The microphone step: the device to use, the live sound as the main thing,
 * and help last. Once Voocl heard the user, the bar says Enter goes on.
 */
export function MicrophoneStep({ nav }: { nav: StepNav }) {
  const { settings } = useSettings();
  const { error: listError } = useMicrophones();
  const { recent, heard, error: testError } = useMicrophoneLevel(settings.microphoneId, true);
  const error = listError ?? testError;
  useEnter(heard, nav.onNext);

  return (
    <StepFrame
      nav={nav}
      title="Say something"
      intro="Check that Voocl hears you. Any sentence will do."
      note={heard ? "Press Enter to continue" : askNote}
      primary={{ label: "Continue", onClick: nav.onNext, pulse: heard }}
    >
      <label className="mb-4 block">
        <span className="mb-1.5 block text-sm font-medium text-pencil">Microphone</span>
        {/* On the canvas, the field needs the darker outline for 3:1. */}
        <MicrophoneSelect className="border-control" />
      </label>
      <div className="flex h-[140px] flex-col justify-center rounded-lg border border-outline bg-paper px-5 shadow-card">
        <LevelWave recent={recent} />
        <div className="mt-1 flex h-6 items-center text-base">
          {error !== undefined ? (
            <p role="alert" className="text-sm text-live">
              {error}
            </p>
          ) : (
            <p role="status" className="flex items-center gap-2 font-medium">
              {heard ? (
                <span className="flex animate-pop items-center gap-2 text-ok">
                  <span className="grid size-5 place-items-center rounded-full bg-ok text-paper">
                    <Check className="size-3.5" strokeWidth={3} aria-hidden="true" />
                  </span>
                  We hear you
                </span>
              ) : (
                <span className="text-pencil">Listening…</span>
              )}
            </p>
          )}
        </div>
      </div>
      {/* Help comes last, right under the sound it's about. */}
      <Disclosure
        label="Can’t hear anything?"
        className="mt-3"
        contentClassName="mt-1 max-w-[60ch] text-sm text-pencil"
      >
        Pick another microphone above, and check that it isn’t muted. On Windows, open Settings,
        Privacy &amp; security, Microphone, and allow desktop apps to use it.
      </Disclosure>
    </StepFrame>
  );
}

/** Enter anywhere but in a control goes on, once the user was heard. */
function useEnter(on: boolean, go: () => void) {
  useEffect(() => {
    if (!on) return;
    const onKey = (e: KeyboardEvent) => {
      const target = e.target;
      const inControl =
        target instanceof HTMLElement && target.closest("button, input, textarea, select, [role]");
      if (e.key === "Enter" && !inControl) go();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
    };
  }, [on, go]);
}
