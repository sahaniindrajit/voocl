import { useState } from "react";
import { LevelMeter } from "@/components/level-meter";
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

  return (
    <Select
      value={settings.microphoneId === "" ? systemDefault : settings.microphoneId}
      onValueChange={(id) => {
        update({ microphoneId: id === systemDefault ? "" : id }).catch(reportError);
      }}
    >
      <SelectTrigger aria-label="Microphone" className={className} />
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

/** Chooses a microphone, and tests whether it hears anything. */
export function MicrophonePicker() {
  const { settings } = useSettings();
  const { error: listError } = useMicrophones();
  const [testing, setTesting] = useState(false);
  const { level, error: testError } = useMicrophoneLevel(settings.microphoneId, testing);
  const error = listError ?? testError;

  return (
    <div>
      <div className="flex items-center gap-2">
        <MicrophoneSelect className="max-w-[26rem]" />
        <Button
          variant="outline"
          onClick={() => {
            setTesting(!testing);
          }}
        >
          {testing ? "Stop test" : "Test"}
        </Button>
        {testing && error === undefined && (
          <span className="ml-2">
            <LevelMeter level={level} />
          </span>
        )}
      </div>
      {error !== undefined && (
        <p role="alert" className="mt-1.5 text-sm text-live">
          {error}
        </p>
      )}
    </div>
  );
}
