import { useState } from "react";
import { LevelMeter } from "@/components/level-meter";
import { Row } from "@/components/page";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger } from "@/components/ui/select";
import { useMicrophoneLevel, useMicrophones } from "@/hooks/use-microphones";
import { useSettings } from "@/hooks/use-settings";
import { reportError } from "@/lib/report-error";

const systemDefault = "default";

/** Chooses a microphone. System default names the one it stands for. */
export function MicrophoneSelect({ className }: { className?: string }) {
  const { settings, update } = useSettings();
  const { microphones } = useMicrophones();
  const missing =
    settings.microphoneId !== "" &&
    microphones !== undefined &&
    !microphones.some((m) => m.id === settings.microphoneId);
  const current = microphones?.find((m) => m.default)?.name;
  const chosen =
    settings.microphoneId === ""
      ? current
      : microphones?.find((m) => m.id === settings.microphoneId)?.name;

  return (
    <Select
      value={settings.microphoneId === "" ? systemDefault : settings.microphoneId}
      onValueChange={(id) => {
        update({ microphoneId: id === systemDefault ? "" : id }).catch(reportError);
      }}
    >
      <SelectTrigger aria-label="Microphone" title={chosen} className={className} />
      <SelectContent>
        <SelectItem value={systemDefault}>
          System default
          {current !== undefined && <span className="font-normal text-pencil"> · {current}</span>}
        </SelectItem>
        {missing && (
          <SelectItem value={settings.microphoneId}>Not connected, using default</SelectItem>
        )}
        {microphones?.map((m) => (
          <SelectItem key={m.id} value={m.id}>
            {m.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

/**
 * The microphone setting: its name on the left, and the picker with a test on
 * the right. While testing, the level shows under the name.
 */
export function MicrophoneSetting() {
  const { settings } = useSettings();
  const { error: listError } = useMicrophones();
  const [testing, setTesting] = useState(false);
  const { level, error: testError } = useMicrophoneLevel(settings.microphoneId, testing);
  const error = listError ?? testError;

  return (
    <Row>
      <div className="flex min-h-9 items-center justify-between gap-6">
        <div className="min-w-0">
          <h3 className="font-medium">Microphone</h3>
          {error !== undefined ? (
            <p role="alert" className="text-sm text-live">
              {error}
            </p>
          ) : testing ? (
            <p className="flex h-5 items-center" aria-label="Sound level">
              <LevelMeter level={level} />
            </p>
          ) : (
            <p className="text-sm text-pencil">Used for every dictation</p>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <MicrophoneSelect className="w-[280px]" />
          <Button
            variant="outline"
            className="w-24"
            onClick={() => {
              setTesting(!testing);
            }}
          >
            {testing ? "Stop" : "Test"}
          </Button>
        </div>
      </div>
    </Row>
  );
}
