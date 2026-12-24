import { Mic, Square } from "lucide-react";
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
        <SelectItem value={systemDefault} hint={current === undefined ? undefined : `, ${current}`}>
          System default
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
 * The microphone setting: its name on the left; a test and the picker on the
 * right. While testing, the level shows under its description.
 */
export function MicrophoneSetting() {
  const { settings } = useSettings();
  const { error: listError } = useMicrophones();
  const [testing, setTesting] = useState(false);
  const { level, error: testError } = useMicrophoneLevel(settings.microphoneId, testing);
  const error = listError ?? testError;
  const test = (
    <Button
      variant="ghost"
      className="text-md"
      aria-pressed={testing}
      onClick={() => {
        setTesting(!testing);
      }}
    >
      {testing ? <Square /> : <Mic />}
      {testing ? "Stop" : "Test"}
    </Button>
  );

  return (
    <Row>
      <div className="flex min-h-9 items-center justify-between gap-6">
        <div className="min-w-0">
          <h3 className="leading-5">Microphone</h3>
          {error !== undefined ? (
            <p role="alert" className="text-md text-live">
              {error}
            </p>
          ) : (
            <p className="text-md text-pencil">Used for every dictation</p>
          )}
          {/* While testing, the level shows under the description. */}
          {testing && error === undefined && (
            <p className="mt-1.5 flex h-4 items-center">
              <span aria-label="Sound level">
                <LevelMeter level={level} />
              </span>
            </p>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {test}
          <MicrophoneSelect className="w-60" />
        </div>
      </div>
    </Row>
  );
}
