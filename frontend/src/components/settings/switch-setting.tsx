import { rowStyle } from "@/components/page";
import { Switch } from "@/components/ui/switch";

type SwitchSettingProps = {
  name: string;
  /** What happens while it's on, in a few words. */
  does: string;
  on: boolean;
  onChange: (on: boolean) => void;
};

/** A setting that's on or off: what it does on the left, the switch on the right. */
export function SwitchSetting({ name, does, on, onChange }: SwitchSettingProps) {
  return (
    <label className={`${rowStyle} flex items-center justify-between gap-6 px-5 py-3.5`}>
      <span>
        <span className="block font-medium">{name}</span>
        <span className="block text-sm text-pencil">{does}</span>
      </span>
      <Switch checked={on} onCheckedChange={onChange} aria-label={name} />
    </label>
  );
}
