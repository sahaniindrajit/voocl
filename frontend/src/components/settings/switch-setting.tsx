import { Row } from "@/components/page";
import { Switch } from "@/components/ui/switch";

type SwitchSettingProps = {
  name: string;
  /** What happens while it's on. */
  does: string;
  on: boolean;
  onChange: (on: boolean) => void;
};

/** A setting that's on or off. */
export function SwitchSetting({ name, does, on, onChange }: SwitchSettingProps) {
  return (
    <label className="block">
      <Row className="py-2" margin={<span className="text-pencil">{name}</span>}>
        <span className="flex items-start gap-3">
          <Switch checked={on} onCheckedChange={onChange} aria-label={name} className="mt-0.5" />
          <span>{does}</span>
        </span>
      </Row>
    </label>
  );
}
