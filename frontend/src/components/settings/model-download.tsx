import { Confirm } from "@/components/confirm";
import { Button } from "@/components/ui/button";
import { ModelState, useModel } from "@/hooks/use-model";
import { megabytes } from "@/lib/format";
import { reportError } from "@/lib/report-error";

/** Downloads or removes the local speech model. */
export function ModelDownload() {
  const { status, error, download, pause, remove } = useModel();
  if (status === undefined) return null;
  const total = megabytes(status.total);
  const done = megabytes(status.done);

  if (status.state === ModelState.StateReady) {
    return (
      <p className="flex flex-wrap items-baseline gap-x-4 py-1.5">
        <span>Downloaded, {total} MB.</span>
        <Confirm
          title="Remove the speech model?"
          description={`Claude and Local mode need it. Downloading it again takes ${total} MB.`}
          action="Remove"
          onConfirm={() => {
            remove().catch(reportError);
          }}
        >
          <Button variant="quiet">Remove</Button>
        </Confirm>
      </p>
    );
  }

  const downloading = status.state === ModelState.StateDownloading;
  const started = downloading || status.done > 0;
  return (
    <div>
      <div className="flex items-center gap-4">
        {started ? (
          <progress
            aria-label="Model download"
            value={status.done}
            max={status.total}
            className="h-1.5 min-w-0 flex-1 appearance-none overflow-hidden rounded-full [&::-webkit-progress-bar]:bg-rule [&::-webkit-progress-value]:bg-leaf"
          />
        ) : (
          <p className="flex-1">Recognizes speech on this computer. One download of {total} MB.</p>
        )}
        <Button
          variant={downloading ? "outline" : "default"}
          onClick={downloading ? pause : download}
        >
          {downloading ? "Pause" : started ? "Continue" : "Download"}
        </Button>
      </div>
      {started && (
        <p className="text-sm text-pencil tabular-nums">
          {done} of {total} MB{downloading ? ". You can close this window meanwhile." : ", paused."}
        </p>
      )}
      {error !== undefined && (
        <p role="alert" className="text-sm text-live">
          {error}
        </p>
      )}
    </div>
  );
}
