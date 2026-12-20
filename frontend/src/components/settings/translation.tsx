import { Setting } from "@/components/settings/setting";
import { Select, SelectContent, SelectItem, SelectTrigger } from "@/components/ui/select";
import { useLanguages } from "@/hooks/use-languages";
import { Style, useSettings } from "@/hooks/use-settings";
import { reportError } from "@/lib/report-error";

const off = "off";

/** Chooses the language Voocl writes in. */
export function Translation() {
  const { settings, update } = useSettings();
  const languages = useLanguages();
  const raw = settings.style === Style.StyleRaw;
  return (
    <Setting
      name="Write in"
      hint={
        raw && settings.translateTo !== ""
          ? "Raw is never translated. Choose Clean or Formal."
          : "You speak English, and Voocl translates."
      }
    >
      <Select
        value={settings.translateTo === "" ? off : settings.translateTo}
        onValueChange={(code) => {
          update({ translateTo: code === off ? "" : code }).catch(reportError);
        }}
      >
        <SelectTrigger aria-label="Write in" className="max-w-64" />
        <SelectContent>
          <SelectItem value={off}>English, as spoken</SelectItem>
          {languages.map(({ code, name }) => (
            <SelectItem key={code} value={code}>
              {name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </Setting>
  );
}
