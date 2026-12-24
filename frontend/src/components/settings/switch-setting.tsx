import type { Icon } from "@phosphor-icons/react";
import { useId } from "react";
import { rowStyle } from "@/components/page";
import { SettingLabel } from "@/components/settings/setting";
import { Switch } from "@/components/ui/switch";

type SwitchSettingProps = {
  icon?: Icon;
  name: string;
  /** What happens while it's on, in a few words. */
  does: string;
  on: boolean;
  onChange: (on: boolean) => void;
  disabled?: boolean;
};

/** A setting that's on or off: what it does on the left, the switch on the right. */
export function SwitchSetting({
  icon,
  name,
  does,
  on,
  onChange,
  disabled = false,
}: SwitchSettingProps) {
  const hintId = useId();
  return (
    <label className={`${rowStyle} flex items-center justify-between gap-6 px-5 py-3.5`}>
      <SettingLabel as="span" icon={icon} name={name} hint={does} hintId={hintId} />
      <Switch
        checked={on}
        onCheckedChange={onChange}
        aria-label={name}
        aria-describedby={hintId}
        disabled={disabled}
      />
    </label>
  );
}
