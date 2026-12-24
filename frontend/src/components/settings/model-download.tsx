import { CheckCircleIcon, PauseIcon, PlayIcon } from "@phosphor-icons/react";
import { useState } from "react";
import { Confirm } from "@/components/confirm";
import { Button } from "@/components/ui/button";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { MoreMenu } from "@/components/ui/menu-button";
import { Tooltip } from "@/components/ui/tooltip";
import { ModelState, useModel } from "@/hooks/use-model";
import { megabytes } from "@/lib/format";
import { reportError } from "@/lib/report-error";

/** Downloads or removes the local speech model, on one line under the modes. */
export function ModelDownload() {
  const { status, error, download, pause, remove } = useModel();
  const [removing, setRemoving] = useState(false);
  if (status === undefined) return null;
  const total = megabytes(status.total);
  const done = megabytes(status.done);

  if (status.state === ModelState.StateReady) {
    return (
      <div className="flex min-h-8 items-center gap-2">
        <p className="mr-auto flex items-center gap-2 text-md font-medium">
          <CheckCircleIcon className="size-5 text-ok" weight="fill" aria-hidden="true" />
          Speech model downloaded{" "}
          <span className="text-sm font-normal text-pencil tabular-nums">{total} MB</span>
        </p>
        <MoreMenu label="More for the speech model" className="-mr-2">
          <DropdownMenuItem
            destructive
            onSelect={() => {
              setRemoving(true);
            }}
          >
            Remove speech model
          </DropdownMenuItem>
        </MoreMenu>
        <Confirm
          open={removing}
          onOpenChange={setRemoving}
          title="Remove the speech model?"
          description={`Claude and Local mode need it. Downloading it again takes ${total} MB.`}
          action="Remove speech model"
          onConfirm={() => {
            remove().catch(reportError);
          }}
        />
      </div>
    );
  }

  const downloading = status.state === ModelState.StateDownloading;
  const started = downloading || status.done > 0;
  const percent = Math.floor((status.done / Math.max(status.total, 1)) * 100);
  return (
    <div>
      <div className="flex min-h-8 items-center gap-3">
        <div className="min-w-0 flex-1">
          <p className="flex items-baseline justify-between gap-3 text-md">
            <span className="font-medium">Speech model</span>
            <span className="text-sm text-pencil tabular-nums">
              {started && !downloading && "Paused · "}
              {started ? `${done} of ${total} MB · ${String(percent)}%` : `${total} MB, once`}
            </span>
          </p>
          {started && (
            <progress
              aria-label="Model download"
              value={status.done}
              max={status.total}
              className="mt-1.5 block h-1 w-full appearance-none overflow-hidden rounded-full [&::-webkit-progress-bar]:rounded-full [&::-webkit-progress-bar]:bg-line [&::-webkit-progress-value]:rounded-full [&::-webkit-progress-value]:bg-leaf [&::-webkit-progress-value]:transition-[width]"
            />
          )}
        </div>
        {started ? (
          <Tooltip label={downloading ? "Pause download" : "Resume download"}>
            {/* A 32 px icon button whose icon ends on the card's inner edge, under "Get a key". */}
            <Button
              variant="icon"
              className="-mr-2"
              aria-label={downloading ? "Pause download" : "Resume download"}
              onClick={downloading ? pause : download}
            >
              {downloading ? <PauseIcon /> : <PlayIcon />}
            </Button>
          </Tooltip>
        ) : (
          <Button data-fix="model" onClick={download}>
            Download
          </Button>
        )}
      </div>
      {/* The same in the setup and the settings: nothing waits for it. */}
      {downloading && (
        <p className="mt-1 text-sm leading-4 text-pencil">
          Downloads in the background. You can keep going.
        </p>
      )}
      {error !== undefined && (
        <p role="alert" className="mt-1 text-sm text-live">
          {error}
        </p>
      )}
    </div>
  );
}
