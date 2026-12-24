import { MicrophoneIcon, StopIcon, WaveformIcon } from "@phosphor-icons/react";
import { useState } from "react";
import { LevelMeter } from "@/components/level-meter";
import { Row } from "@/components/page";
import { settingLine } from "@/components/settings/setting";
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
 * right. While testing, the level takes the description's place, on a line
 * as tall, and the button says Stop at the same width, so nothing moves.
 */
export function MicrophoneSetting() {
  const { settings } = useSettings();
  const { error: listError } = useMicrophones();
  const [testing, setTesting] = useState(false);
  const { level, error: testError } = useMicrophoneLevel(settings.microphoneId, testing);
  const error = listError ?? testError;

  let line = <p className="mt-0.5 text-md text-pencil">Used for every dictation</p>;
  if (error !== undefined)
    line = (
      <p role="alert" className="text-md text-live">
        {error}
      </p>
    );
  else if (testing)
    line = (
      <p className="mt-0.5 flex h-5 items-center">
        <span aria-label="Sound level">
          <LevelMeter level={level} />
        </span>
      </p>
    );

  return (
    <Row>
      <div className={settingLine}>
        <div className="flex min-w-0 flex-[1_1_14rem] items-center gap-3">
          {/* As wide as the other settings' icons, so the names line up. */}
          <span className="grid w-7 shrink-0 place-items-center">
            <MicrophoneIcon className="size-5.5 text-leaf" weight="duotone" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h3 className="leading-5 font-medium">Microphone</h3>
            {line}
          </div>
        </div>
        <div className="ml-auto flex min-w-0 items-center gap-2">
          <Button
            variant="secondary"
            className="min-w-[5.5rem]"
            aria-pressed={testing}
            onClick={() => {
              setTesting(!testing);
            }}
          >
            {testing ? <StopIcon weight="fill" /> : <WaveformIcon />}
            {testing ? "Stop" : "Test"}
          </Button>
          <MicrophoneSelect className="w-60 min-w-0 shrink" />
        </div>
      </div>
    </Row>
  );
}
