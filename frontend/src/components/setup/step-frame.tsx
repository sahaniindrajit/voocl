import { type ReactNode, useEffect, useId, useRef } from "react";
import { Mark } from "@/components/mark";
import { Button } from "@/components/ui/button";
import { ModelState, useModel } from "@/hooks/use-model";
import { useMoreBelow } from "@/hooks/use-more-below";
import { Mode, useSettings } from "@/hooks/use-settings";
import { megabytes } from "@/lib/format";

const stepNames = ["Microphone", "Mode", "Shortcut", "Try it"];

/** Where a step is in the setup, and how to move on from it. */
export type StepNav = { at: number; onBack: () => void; onNext: () => void };

/** The step's main button, on the right of the bottom bar. */
export type StepAction = {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  /** Rings once, softly, when the step is done and the button is the way on. */
  pulse?: boolean;
  /** Takes focus once it's on, so Enter goes on. Its ring shows only for the keyboard. */
  focus?: boolean;
  /** Keeps its place but isn't there, so the buttons right of it never move. */
  hidden?: boolean;
};

type StepFrameProps = {
  nav: StepNav;
  title: string;
  intro: ReactNode;
  children: ReactNode;
  /** The main button, always there: off, with the note saying why, until the step is done. */
  primary: StepAction;
  /** A quiet way past the step, left of Back, so the buttons right of it never move. */
  skip?: StepAction;
  /** A line on the left of the bar, such as why the main button is off. */
  note?: ReactNode;
};

/**
 * A setup step, anchored to the top: the progress 72 px from the top in every
 * step and state, the step under it, and at the window's bottom the same bar
 * in every step and state: a note, Skip where it's allowed, Back and the main
 * button. Only the step scrolls, between the two: the header is an opaque
 * block on the canvas, so nothing ever shows behind the progress, and once
 * the step has scrolled it fades in over 12 px under it. While there's more
 * below, the step fades out over 32 px above the bar, and the bar casts a soft
 * shadow over it; 96 px at its end let the last of it scroll clear of the fade.
 */
export function StepFrame({ nav, title, intro, children, primary, skip, note }: StepFrameProps) {
  const titleId = useId();
  const noteId = useId();
  const primaryRef = useRef<HTMLButtonElement>(null);
  // The step's own bottom padding, 96 px, is room to scroll clear of the fade, not more to see.
  const [scrollRef, more, scrolled] = useMoreBelow(96);
  const focus = primary.focus === true && primary.disabled !== true;
  useEffect(() => {
    if (focus) primaryRef.current?.focus();
  }, [focus]);
  return (
    <main className="flex h-full flex-col bg-canvas">
      {/* The top edge of the step: the step scrolls under it, never behind the progress. */}
      <header className="relative z-10 shrink-0 bg-canvas px-8 pt-[72px] pb-4">
        <div className="mx-auto w-full max-w-[32rem]">
          <Progress at={nav.at} />
        </div>
        {/* Once the step has scrolled, it fades in from the header, as it fades out above the bar. */}
        <div
          aria-hidden="true"
          data-testid="step-top-fade"
          className={`pointer-events-none absolute inset-x-0 top-full h-3 bg-linear-to-b from-canvas to-transparent transition-opacity ${scrolled ? "opacity-100" : "opacity-0"}`}
        />
      </header>
      <div
        ref={scrollRef}
        className={`min-h-0 flex-1 overflow-y-auto px-8 ${more ? "mask-b-from-[calc(100%-2rem)]" : ""}`}
      >
        <section aria-labelledby={titleId} className="mx-auto w-full max-w-[32rem] pt-3 pb-24">
          <h1 id={titleId} className="text-xl type-display">
            {title}
          </h1>
          <p className="mt-1.5 mb-4 max-w-[60ch] text-pretty text-pencil">{intro}</p>
          {children}
        </section>
      </div>
      {/* While the step goes on under it, the bar casts a soft shadow upward. */}
      <footer
        className={`relative shrink-0 border-t border-rule bg-canvas px-8 transition-shadow ${more ? "shadow-[0_-8px_16px_-8px_rgb(0_0_0/0.12)] dark:shadow-[0_-8px_16px_-8px_rgb(0_0_0/0.5)]" : ""}`}
      >
        <div className="mx-auto flex min-h-16 max-w-[32rem] items-center gap-2 py-3.5">
          <div
            id={noteId}
            aria-live="polite"
            className="mr-auto min-w-0 truncate pr-4 text-sm leading-4 whitespace-nowrap text-pencil"
          >
            {note ?? <DownloadNote />}
          </div>
          {skip !== undefined && (
            <Button
              variant="ghost"
              size="lg"
              className={`px-2.5 ${skip.hidden === true ? "invisible" : ""}`}
              aria-hidden={skip.hidden}
              inert={skip.hidden}
              onClick={skip.onClick}
            >
              {skip.label}
            </Button>
          )}
          {nav.at > 0 && (
            <Button variant="ghost" size="lg" className="px-2.5" onClick={nav.onBack}>
              Back
            </Button>
          )}
          <Button
            ref={primaryRef}
            size="lg"
            className={`ml-2 ${primary.pulse === true ? "animate-ring" : ""}`}
            disabled={primary.disabled}
            aria-describedby={primary.disabled === true ? noteId : undefined}
            onClick={primary.onClick}
          >
            {primary.label}
          </Button>
        </div>
      </footer>
    </main>
  );
}

/**
 * Voocl's mark and the step's number over four equal parts: the steps done and this one are green, each filling over
 * 250 ms as its step opens; the rest `line`, in dark white at 16%. That the last step worked, its own header says.
 */
function Progress({ at }: { at: number }) {
  const labelId = useId();
  const n = stepNames.length;
  return (
    <div>
      {/* The sidebar's mark, 20 px, on the row of the step's number, which is on the right. */}
      <div className="mb-2.5 flex h-5 items-center justify-between">
        <Mark className="h-5 w-auto" />
        <p id={labelId} className="text-sm text-pencil tabular-nums">
          Step {at + 1} of {n}
        </p>
      </div>
      <div
        role="progressbar"
        aria-labelledby={labelId}
        aria-valuemin={1}
        aria-valuemax={n}
        aria-valuenow={at + 1}
        aria-valuetext={`Step ${String(at + 1)} of ${String(n)}: ${stepNames[at] ?? ""}`}
        className="grid grid-cols-4 gap-1.5"
      >
        {stepNames.map((name, i) => (
          <span
            key={name}
            className={`h-1 rounded-full transition-colors duration-250 ${
              i <= at ? "bg-brand-solid" : "bg-line dark:bg-white/16"
            }`}
          />
        ))}
      </div>
    </div>
  );
}

/** While the speech model downloads, how far it got. */
function DownloadNote() {
  const { settings } = useSettings();
  const { status } = useModel();
  if (settings.mode === Mode.ModeOpenAI || status?.state !== ModelState.StateDownloading)
    return null;
  return (
    <span className="tabular-nums">
      Speech model: {megabytes(status.done)} of {megabytes(status.total)} MB
    </span>
  );
}
