import type { ReactNode } from "react";
import type { ModelWait } from "@/hooks/use-model-wait";

/** What a box to try dictating in says while the speech model isn't there yet. */
function modelWaitText({ state, percent }: ModelWait): string {
  if (state === "downloading") return `Speech model downloading… ${String(percent)}%`;
  if (state === "paused") return `Speech model paused at ${String(percent)}%`;
  return "No speech model yet";
}

/**
 * Inside an empty box while the speech model isn't there: how far it got, on
 * a thin line in the logo's green under it, then what to do once it's there
 * (dimmed) or how to get it. It turns into the box's usual hint by itself.
 */
export function ModelWaitHint({ wait, then }: { wait: ModelWait; then?: ReactNode }) {
  return (
    <span className="block text-pencil">
      <span className="block tabular-nums">{modelWaitText(wait)}</span>
      {wait.state !== "missing" && (
        <span
          role="progressbar"
          aria-label="Speech model"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={wait.percent}
          className="mt-2 block h-0.5 w-48 overflow-hidden rounded-full bg-line"
        >
          <span
            className="block h-full rounded-full bg-brand-solid transition-[width] duration-300"
            style={{ width: `${String(wait.percent)}%` }}
          />
        </span>
      )}
      {then !== undefined && <span className="mt-2 block">{then}</span>}
    </span>
  );
}
