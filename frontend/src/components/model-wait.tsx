import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { useModel } from "@/hooks/use-model";
import type { ModelWait } from "@/hooks/use-model-wait";
import { megabytes } from "@/lib/format";

/**
 * Inside an empty box while the speech model isn't there, at its top like
 * the box's usual hint. Downloading: "Speech model downloading…" with the
 * percentage on the right, over a 3 px line in the logo's green across the
 * box's inner width, then what to do once it's there. Paused: "Speech model
 * paused at 31%" with a button on the right that resumes it right here, over
 * the same line, stalled, its part at half strength. Never started: what it
 * is, with a button that gets it. It turns into the box's usual hint by itself.
 */
export function ModelWaitHint({ wait, then }: { wait: ModelWait; then?: ReactNode }) {
  const { download } = useModel();
  const downloading = wait.state === "downloading";
  let label = "No speech model yet";
  if (downloading) label = "Speech model downloading…";
  else if (wait.state === "paused") label = `Speech model paused at ${String(wait.percent)}%`;
  return (
    <span className="block w-full text-pencil">
      <span className="flex h-5 items-center justify-between gap-3 tabular-nums">
        <span>{label}</span>
        {downloading ? (
          <span>{`${String(wait.percent)}%`}</span>
        ) : (
          // The box's hint lets the pointer through; this button takes it, 24 px on a 20 px line.
          <Button
            variant="link"
            className="pointer-events-auto -my-0.5 h-6 text-md"
            onClick={download}
          >
            {wait.state === "paused"
              ? "Resume download"
              : `Download speech model (${megabytes(wait.total)} MB)`}
          </Button>
        )}
      </span>
      {wait.state !== "missing" && (
        <span
          role="progressbar"
          aria-label="Speech model"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={wait.percent}
          aria-valuetext={downloading ? undefined : `Paused at ${String(wait.percent)}%`}
          className="mt-2 block h-[3px] w-full overflow-hidden rounded-full bg-line"
        >
          <span
            className={`block h-full rounded-full bg-brand-solid transition-[width] duration-300 ${downloading ? "" : "opacity-50"}`}
            style={{ width: `${String(wait.percent)}%` }}
          />
        </span>
      )}
      {downloading && then !== undefined && <span className="mt-2 block">{then}</span>}
    </span>
  );
}
