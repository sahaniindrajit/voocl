import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { useModel } from "@/hooks/use-model";
import type { ModelWait } from "@/hooks/use-model-wait";
import { megabytes } from "@/lib/format";

/**
 * Inside an empty box while the speech model isn't there, centered in it.
 * Downloading: "Speech model downloading…" with the percentage on the right,
 * over a 3 px line in the logo's green across the box's inner width, then
 * what to do once it's there. Paused or never started: what it is on the
 * left, and on the right a button that gets it right here. It turns into the
 * box's usual hint by itself.
 */
export function ModelWaitHint({ wait, then }: { wait: ModelWait; then?: ReactNode }) {
  const { download } = useModel();
  if (wait.state !== "downloading") {
    return (
      <span className="flex w-full items-center justify-between gap-3 text-pencil tabular-nums">
        <span>
          {wait.state === "paused"
            ? `Speech model paused at ${String(wait.percent)}%`
            : "No speech model yet"}
        </span>
        {/* The box's hint lets the pointer through; this button takes it. */}
        <Button variant="link" className="pointer-events-auto h-6 text-md" onClick={download}>
          {wait.state === "paused"
            ? "Resume download"
            : `Download speech model (${megabytes(wait.total)} MB)`}
        </Button>
      </span>
    );
  }
  return (
    <span className="block w-full text-pencil">
      <span className="flex items-baseline justify-between gap-3 tabular-nums">
        <span>Speech model downloading…</span>
        <span>{`${String(wait.percent)}%`}</span>
      </span>
      <span
        role="progressbar"
        aria-label="Speech model"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={wait.percent}
        className="mt-2 block h-[3px] w-full overflow-hidden rounded-full bg-line"
      >
        <span
          className="block h-full rounded-full bg-brand-solid transition-[width] duration-300"
          style={{ width: `${String(wait.percent)}%` }}
        />
      </span>
      {then !== undefined && <span className="mt-2 block">{then}</span>}
    </span>
  );
}
