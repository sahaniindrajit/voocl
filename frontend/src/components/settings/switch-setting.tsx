import { rowStyle } from "@/components/page";
import { Switch } from "@/components/ui/switch";

type SwitchSettingProps = {
  name: string;
  /** What happens while it's on, in a few words. */
  does: string;
  on: boolean;
  onChange: (on: boolean) => void;
  disabled?: boolean;
};

/** A setting that's on or off: what it does on the left, the switch on the right. */
export function SwitchSetting({ name, does, on, onChange, disabled = false }: SwitchSettingProps) {
  return (
    <label className={`${rowStyle} flex items-center justify-between gap-6 px-5 py-3`}>
      <span>
        <span className="block leading-5">{name}</span>
        <span className="block text-md text-pencil">{does}</span>
      </span>
      <Switch
        checked={on}
        onCheckedChange={onChange}
        aria-label={name}
        disabled={disabled}
        className="disabled:cursor-not-allowed disabled:opacity-50"
      />
    </label>
  );
}
