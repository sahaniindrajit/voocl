import { Check, ChevronRight } from "lucide-react";
import { Collapsible } from "radix-ui";
import { useEffect } from "react";
import { LevelWave } from "@/components/level-meter";
import { MicrophoneSelect } from "@/components/settings/microphone-picker";
import { type StepNav, StepFrame } from "@/components/setup/step-frame";
import { useMicrophoneLevel, useMicrophones } from "@/hooks/use-microphones";
import { useSettings } from "@/hooks/use-settings";

/**
 * The microphone step: the live sound as the main thing, and the device to
 * use. Once Voocl heard the user, Enter goes on.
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
      primary={{ label: "Continue", onClick: nav.onNext }}
    >
      <div className="rounded-lg border border-rule bg-paper px-5 pt-4 pb-3">
        <LevelWave recent={recent} />
        <div className="mt-2 flex h-6 items-center text-md">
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
      <label className="mt-6 block">
        <span className="mb-1.5 block text-sm font-medium">Microphone</span>
        {/* On the canvas, the field needs the darker outline for 3:1. */}
        <MicrophoneSelect className="border-control" />
      </label>
      <Collapsible.Root className="group/help mt-4">
        {/* The chevron hangs in the margin, so the words line up with the column. */}
        <Collapsible.Trigger className="-ml-[1.125rem] flex h-7 items-center gap-1 rounded-sm text-sm font-medium text-pencil hover:text-ink">
          <ChevronRight
            className="size-3.5 transition-transform group-data-[state=open]/help:rotate-90"
            aria-hidden="true"
          />
          Can’t hear anything?
        </Collapsible.Trigger>
        <Collapsible.Content className="mt-1 max-w-[60ch] text-sm text-pencil">
          Pick another microphone above, and check that it isn’t muted. On Windows, open Settings,
          Privacy &amp; security, Microphone, and allow desktop apps to use it.
        </Collapsible.Content>
      </Collapsible.Root>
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
