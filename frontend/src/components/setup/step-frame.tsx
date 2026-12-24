import {
  CheckIcon,
  CursorTextIcon,
  type Icon,
  KeyboardIcon,
  MicrophoneIcon,
  WaveformIcon,
} from "@phosphor-icons/react";
import { type ReactNode, useEffect, useId, useRef } from "react";
import { Mark, Wordmark } from "@/components/mark";
import { SetupShell } from "@/components/setup/setup-shell";
import { Button } from "@/components/ui/button";
import { ModelState, useModel } from "@/hooks/use-model";
import { useMoreBelow } from "@/hooks/use-more-below";
import { Mode, useSettings } from "@/hooks/use-settings";
import { megabytes } from "@/lib/format";

const steps: { name: string; icon: Icon }[] = [
  { name: "Microphone", icon: MicrophoneIcon },
  { name: "Mode", icon: WaveformIcon },
  { name: "Shortcut", icon: KeyboardIcon },
  { name: "Try it", icon: CursorTextIcon },
];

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
  /** There's no step after this one: without a key there's nothing to try. */
  last?: boolean;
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

/** The step and its bar share this column. */
const column = "mx-auto w-full max-w-[46rem]";

/**
 * A setup step: the steps on the frame, where the app has its navigation, the
 * step on the sheet next to them, and at the sheet's bottom the same bar in
 * every step and state: a note, Skip where it's allowed, Back and the main
 * button. Only the step scrolls; while there's more of it, it fades out above
 * the bar.
 */
export function StepFrame({
  nav,
  last = false,
  title,
  intro,
  children,
  primary,
  skip,
  note,
}: StepFrameProps) {
  const titleId = useId();
  const noteId = useId();
  const primaryRef = useRef<HTMLButtonElement>(null);
  // The step's own bottom padding, 40 px, isn't more to see.
  const [scrollRef, more] = useMoreBelow(40);
  const focus = primary.focus === true && primary.disabled !== true;
  useEffect(() => {
    if (focus) primaryRef.current?.focus();
  }, [focus]);
  // What had the focus went away with the step before: go on from this one's title.
  const titleRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (document.activeElement === document.body) titleRef.current?.focus({ preventScroll: true });
  }, []);
  return (
    <SetupShell
      asideClass="grid-cols-[14.25rem_minmax(0,1fr)] max-sm:grid-cols-[3.75rem_minmax(0,1fr)]"
      aside={<Steps at={nav.at} last={last} />}
    >
      <div
        ref={scrollRef}
        className={`min-h-0 flex-1 overflow-y-auto px-5 sm:px-10 ${more ? "mask-b-from-[calc(100%-2rem)]" : ""}`}
      >
        <section
          aria-labelledby={titleId}
          className={`${column} @container pt-8 pb-10 sm:pt-14 shorter:pt-6`}
        >
          <h1
            ref={titleRef}
            id={titleId}
            tabIndex={-1}
            className="type-display text-2xl text-balance outline-none"
          >
            {title}
          </h1>
          <p className="mt-2 mb-7 max-w-[60ch] text-pretty text-pencil shorter:mb-4">{intro}</p>
          {children}
        </section>
      </div>
      <footer className="shrink-0 border-t border-rule px-5 sm:px-10">
        <div
          className={`${column} flex min-h-18 items-center justify-end gap-2 py-4 max-sm:min-h-0 max-sm:py-2.5`}
        >
          <div
            id={noteId}
            aria-live="polite"
            className="mr-auto min-w-0 truncate pr-4 text-sm whitespace-nowrap text-pencil max-sm:sr-only"
          >
            {note ?? <DownloadNote />}
          </div>
          {skip !== undefined && (
            <Button
              variant="ghost"
              size="lg"
              className={`px-3 ${skip.hidden === true ? "invisible" : ""}`}
              aria-hidden={skip.hidden}
              inert={skip.hidden}
              onClick={skip.onClick}
            >
              {skip.label}
            </Button>
          )}
          {nav.at > 0 && (
            <Button variant="ghost" size="lg" className="px-3" onClick={nav.onBack}>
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
    </SetupShell>
  );
}

/**
 * The steps on the frame, looking like the app's navigation: this one lit,
 * the ones done with a check, the rest quiet. For screen readers, a progress
 * bar.
 */
function Steps({ at, last }: { at: number; last: boolean }) {
  const labelId = useId();
  const shown = last ? steps.slice(0, at + 1) : steps;
  const n = shown.length;
  return (
    <div className="flex h-full flex-col overflow-y-auto px-3 pt-5 pb-5 max-sm:px-2">
      <div className="mb-7 flex h-7 items-center pl-3 max-sm:justify-center max-sm:pl-0">
        <Wordmark className="max-sm:hidden" />
        <Mark className="h-5 sm:hidden" />
      </div>
      <div
        role="progressbar"
        aria-labelledby={labelId}
        aria-valuemin={1}
        aria-valuemax={n}
        aria-valuenow={at + 1}
        aria-valuetext={`Step ${String(at + 1)} of ${String(n)}: ${steps[at]?.name ?? ""}`}
        className="space-y-0.5"
      >
        {shown.map(({ name, icon: Icon }, i) => (
          <span
            key={name}
            data-state={i < at ? "done" : i === at ? "now" : "next"}
            className="group/step flex h-10 items-center gap-3 rounded-md px-3 text-md font-medium text-white/65 transition-colors data-[state=done]:text-white/85 data-[state=now]:bg-white/[0.12] data-[state=now]:text-white max-sm:justify-center max-sm:px-0"
          >
            {i < at ? (
              <CheckIcon className="size-[18px] text-leaf" weight="bold" aria-hidden="true" />
            ) : (
              <Icon
                className={`size-[18px] ${i === at ? "text-leaf" : ""}`}
                weight={i === at ? "bold" : "regular"}
                aria-hidden="true"
              />
            )}
            <span className="max-sm:hidden">{name}</span>
          </span>
        ))}
      </div>
      <p
        id={labelId}
        className="mt-auto pt-3 pl-3 text-sm text-white/65 tabular-nums max-sm:sr-only"
      >
        Step {at + 1} of {n}
      </p>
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
