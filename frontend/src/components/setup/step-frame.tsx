import { type ReactNode, useEffect, useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { ModelState, useModel } from "@/hooks/use-model";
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
  /** The last step only: its part of the progress fills once it's done. */
  finished?: boolean;
  /** A line on the left of the bar, such as why the main button is off. */
  note?: ReactNode;
};

/**
 * A setup step, anchored to the top: the progress 72 px from the top in every
 * step and state, the step under it, and at the window's bottom the same bar
 * in every step and state: a note, Skip where it's allowed, Back and the main
 * button. Only the step scrolls, and it fades out above the bar while there's
 * more of it.
 */
export function StepFrame({
  nav,
  title,
  intro,
  children,
  primary,
  skip,
  note,
  finished,
}: StepFrameProps) {
  const titleId = useId();
  const noteId = useId();
  const primaryRef = useRef<HTMLButtonElement>(null);
  const [scrollRef, more] = useMoreBelow();
  const focus = primary.focus === true && primary.disabled !== true;
  useEffect(() => {
    if (focus) primaryRef.current?.focus();
  }, [focus]);
  return (
    <main className="flex h-full flex-col bg-canvas">
      <div className="shrink-0 px-8 pt-[72px]">
        <div className="mx-auto w-full max-w-[32rem]">
          <Progress at={nav.at} finished={finished} />
        </div>
      </div>
      <div
        ref={scrollRef}
        className={`min-h-0 flex-1 overflow-y-auto px-8 ${more ? "mask-b-from-[calc(100%-1.5rem)]" : ""}`}
      >
        <section aria-labelledby={titleId} className="mx-auto w-full max-w-[32rem] pt-8 pb-10">
          <h1 id={titleId} className="text-xl type-display">
            {title}
          </h1>
          <p className="mt-1.5 mb-6 max-w-[60ch] text-pencil">{intro}</p>
          {children}
        </section>
      </div>
      <footer className="shrink-0 border-t border-rule bg-canvas px-8">
        <div className="mx-auto flex min-h-16 max-w-[32rem] items-center gap-2 py-3.5">
          <div id={noteId} aria-live="polite" className="mr-auto min-w-0 pr-4 text-sm text-pencil">
            {note ?? <DownloadNote />}
          </div>
          {skip !== undefined && (
            <Button variant="ghost" className="h-9 text-base" onClick={skip.onClick}>
              {skip.label}
            </Button>
          )}
          {nav.at > 0 && (
            <Button variant="ghost" className="h-9 text-base" onClick={nav.onBack}>
              Back
            </Button>
          )}
          <Button
            ref={primaryRef}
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
 * Whether a scrolling box has more below what shows, kept up to date as it
 * scrolls and as it or its content changes size.
 */
function useMoreBelow() {
  const ref = useRef<HTMLDivElement>(null);
  const [more, setMore] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (el === null) return;
    const check = () => {
      setMore(el.scrollHeight - el.scrollTop - el.clientHeight > 1);
    };
    check();
    const observer = new ResizeObserver(check);
    observer.observe(el);
    for (const child of el.children) observer.observe(child);
    el.addEventListener("scroll", check, { passive: true });
    return () => {
      observer.disconnect();
      el.removeEventListener("scroll", check);
    };
  }, []);
  return [ref, more] as const;
}

/**
 * Four equal parts: the steps done and this one are green. The last part
 * fills, over 250 ms, only once the last step is finished.
 */
function Progress({ at, finished }: { at: number; finished?: boolean }) {
  const labelId = useId();
  const n = stepNames.length;
  return (
    <div>
      <p id={labelId} className="mb-2.5 text-sm text-pencil tabular-nums">
        Step {at + 1} of {n}
      </p>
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
              i < at || (i === at && (i < n - 1 || finished !== false))
                ? "bg-brand-solid"
                : "bg-line"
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
