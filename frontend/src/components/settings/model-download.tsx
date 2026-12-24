import { Check, Pause, Play } from "lucide-react";
import { useState } from "react";
import { Confirm } from "@/components/confirm";
import { Button } from "@/components/ui/button";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { MoreMenu } from "@/components/ui/menu-button";
import { Tooltip } from "@/components/ui/tooltip";
import { ModelState, useModel } from "@/hooks/use-model";
import { useSettings } from "@/hooks/use-settings";
import { megabytes } from "@/lib/format";
import { reportError } from "@/lib/report-error";

/** Downloads or removes the local speech model, on one line inside the chosen mode's card. */
export function ModelDownload() {
  const { status, error, download, pause, remove } = useModel();
  const { settings } = useSettings();
  const [removing, setRemoving] = useState(false);
  if (status === undefined) return null;
  const total = megabytes(status.total);
  const done = megabytes(status.done);

  if (status.state === ModelState.StateReady) {
    return (
      <div className="flex min-h-8 items-center gap-2">
        <p className="mr-auto flex items-center gap-2">
          <Check className="size-4 text-ok" aria-hidden="true" />
          Speech model downloaded <span className="text-pencil tabular-nums">{total} MB</span>
        </p>
        <MoreMenu label="More for the speech model">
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
              {started ? `${done} of ${total} MB · ${String(percent)}%` : `${total} MB, once`}
            </span>
          </p>
          {started && (
            <progress
              aria-label="Model download"
              value={status.done}
              max={status.total}
              className="mt-1.5 block h-1 w-full appearance-none overflow-hidden rounded-full [&::-webkit-progress-bar]:rounded-full [&::-webkit-progress-bar]:bg-line [&::-webkit-progress-value]:rounded-full [&::-webkit-progress-value]:bg-brand-solid [&::-webkit-progress-value]:transition-[width]"
            />
          )}
        </div>
        {started ? (
          <Tooltip label={downloading ? "Pause download" : "Resume download"}>
            {/* A 32 px icon button whose icon ends on the card's inner edge, under "Get a key". */}
            <Button
              variant="icon"
              className="-mr-2"
              aria-label={downloading ? "Pause the download" : "Resume the download"}
              onClick={downloading ? pause : download}
            >
              {downloading ? <Pause /> : <Play />}
            </Button>
          </Tooltip>
        ) : (
          <Button size="sm" data-fix="model" onClick={download}>
            Download
          </Button>
        )}
      </div>
      {/* The setup's card is short on room, and its bar already says Continue works. */}
      {downloading && settings.onboardingDone && (
        <p className="mt-1 text-sm text-pencil">Downloads in the background. You can keep going.</p>
      )}
      {error !== undefined && (
        <p role="alert" className="mt-1 text-sm text-live">
          {error}
        </p>
      )}
    </div>
  );
}
