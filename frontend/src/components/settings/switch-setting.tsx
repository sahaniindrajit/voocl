import { useId } from "react";
import { rowStyle } from "@/components/page";
import { SettingLabel } from "@/components/settings/setting";
import { Switch } from "@/components/ui/switch";

type SwitchSettingProps = {
  name: string;
  /** More about it, where the name doesn't say it all. */
  does?: string;
  on: boolean;
  onChange: (on: boolean) => void;
  disabled?: boolean;
};

/** A setting that's on or off: its name on the left, the switch on the right. */
export function SwitchSetting({ name, does, on, onChange, disabled = false }: SwitchSettingProps) {
  const hintId = useId();
  return (
    <label className={`${rowStyle} flex min-h-13 items-center justify-between gap-6 px-5 py-2.5`}>
      <SettingLabel as="span" name={name} hint={does} hintId={hintId} />
      <Switch
        checked={on}
        onCheckedChange={onChange}
        aria-label={name}
        aria-describedby={does === undefined ? undefined : hintId}
        disabled={disabled}
      />
    </label>
  );
}
