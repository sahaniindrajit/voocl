import { type ReactNode, useId } from "react";
import { Button } from "@/components/ui/button";
import { ModelState, useModel } from "@/hooks/use-model";
import { Mode, useSettings } from "@/hooks/use-settings";
import { megabytes } from "@/lib/format";

const stepNames = ["Microphone", "Mode", "Shortcut", "Try it"];

/** Where a step is in the setup, and how to move on from it. */
export type StepNav = { at: number; onBack: () => void; onNext: () => void };

/** The step's main button, on the right of the bottom bar. */
export type StepAction = { label: string; onClick: () => void; disabled?: boolean };

type StepFrameProps = {
  nav: StepNav;
  title: string;
  intro: ReactNode;
  children: ReactNode;
  /** The main button. It's always there, so the bar never changes shape. */
  primary: StepAction;
  /** A quiet way past the step, left of the main button. */
  skip?: StepAction;
  /** A line on the left of the bar, such as why the main button is off. */
  note?: ReactNode;
};

/**
 * A setup step: the progress on top, the step in the middle, and the same bar
 * at the bottom in every step and state: a note, Back, Skip where it's allowed
 * and the main button, so nothing moves.
 */
export function StepFrame({ nav, title, intro, children, primary, skip, note }: StepFrameProps) {
  const titleId = useId();
  const noteId = useId();
  return (
    <main className="flex h-full flex-col bg-canvas">
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto max-w-[36rem] px-8 pt-7 pb-10">
          <Progress at={nav.at} />
          <section aria-labelledby={titleId} className="mt-12">
            <h1 id={titleId} className="text-xl font-semibold">
              {title}
            </h1>
            <p className="mt-1.5 mb-7 max-w-[60ch] text-pencil">{intro}</p>
            {children}
          </section>
        </div>
      </div>
      <footer className="shrink-0 px-8">
        <div className="mx-auto flex min-h-16 max-w-[32rem] items-center gap-2 border-t border-rule py-3.5">
          <div id={noteId} aria-live="polite" className="mr-auto min-w-0 pr-4 text-sm text-pencil">
            {note ?? <DownloadNote />}
          </div>
          {nav.at > 0 && (
            <Button variant="ghost" className="h-9 text-base" onClick={nav.onBack}>
              Back
            </Button>
          )}
          {skip !== undefined && (
            <Button variant="text" className="h-9 px-2 text-base" onClick={skip.onClick}>
              {skip.label}
            </Button>
          )}
          <Button
            className="ml-2"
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

/** Four equal parts: the steps done and this one are blue. */
function Progress({ at }: { at: number }) {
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
            className={`h-1 rounded-full transition-colors duration-500 ${i <= at ? "bg-leaf" : "bg-line"}`}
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
