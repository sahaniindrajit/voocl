import { useState } from "react";
import { LevelMeter } from "@/components/level-meter";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger } from "@/components/ui/select";
import { useMicrophoneLevel, useMicrophones } from "@/hooks/use-microphones";
import { useSettings } from "@/hooks/use-settings";
import { reportError } from "@/lib/report-error";

const systemDefault = "default";

type MicrophonePickerProps = {
  /** Show the level right away, without a button. */
  alwaysTest?: boolean;
};

/** Chooses a microphone and shows whether it hears anything. */
export function MicrophonePicker({ alwaysTest = false }: MicrophonePickerProps) {
  const { settings, update } = useSettings();
  const { microphones, error: listError } = useMicrophones();
  const [testing, setTesting] = useState(alwaysTest);
  const { level, error: testError } = useMicrophoneLevel(settings.microphoneId, testing);
  const missing =
    settings.microphoneId !== "" &&
    microphones !== undefined &&
    !microphones.some((m) => m.id === settings.microphoneId);
  const error = listError ?? testError;

  return (
    <div>
      <div className="flex items-end gap-4">
        <Select
          value={settings.microphoneId === "" ? systemDefault : settings.microphoneId}
          onValueChange={(id) => {
            update({ microphoneId: id === systemDefault ? "" : id }).catch(reportError);
          }}
        >
          <SelectTrigger aria-label="Microphone" />
          <SelectContent>
            <SelectItem value={systemDefault}>System default</SelectItem>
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
        {!alwaysTest && (
          <Button
            variant="outline"
            onClick={() => {
              setTesting(!testing);
            }}
          >
            {testing ? "Stop test" : "Test"}
          </Button>
        )}
      </div>
      {testing && error === undefined && (
        <div className="mt-3 flex items-center gap-3 text-sm text-pencil">
          <LevelMeter level={level} />
          Say something. The bars should move.
        </div>
      )}
      {error !== undefined && (
        <p role="alert" className="mt-1 text-sm text-live">
          {error}
        </p>
      )}
    </div>
  );
}
