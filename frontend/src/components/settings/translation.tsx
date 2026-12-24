import { TranslateIcon } from "@phosphor-icons/react";
import { useId } from "react";
import { Setting } from "@/components/settings/setting";
import { Select, SelectContent, SelectItem, SelectTrigger } from "@/components/ui/select";
import { useLanguages } from "@/hooks/use-languages";
import { Style, useSettings } from "@/hooks/use-settings";
import { reportError } from "@/lib/report-error";

const off = "off";

/** Chooses the language Voocl writes in. */
export function Translation({ disabled = false }: { disabled?: boolean }) {
  const { settings, update } = useSettings();
  const hintId = useId();
  const languages = useLanguages();
  const raw = settings.style === Style.StyleRaw;
  const target = languages.find(({ code }) => code === settings.translateTo)?.name;
  let hint = "Translate your dictation into another language";
  if (settings.translateTo !== "") {
    hint = raw
      ? "Raw is never translated. Choose Clean or Formal."
      : `Translates your speech into ${target ?? "another language"}`;
  }
  return (
    <Setting icon={TranslateIcon} name="Write in" hint={hint} hintId={hintId}>
      <Select
        disabled={disabled}
        value={settings.translateTo === "" ? off : settings.translateTo}
        onValueChange={(code) => {
          update({ translateTo: code === off ? "" : code }).catch(reportError);
        }}
      >
        <SelectTrigger
          aria-label="Write in"
          aria-describedby={hintId}
          className="w-60 max-w-full"
        />
        <SelectContent>
          <SelectItem value={off}>Same as spoken</SelectItem>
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
