import { Select, SelectContent, SelectItem, SelectTrigger } from "@/components/ui/select";
import { Theme, useSettings } from "@/hooks/use-settings";
import { reportError } from "@/lib/report-error";

const themes: { theme: Theme; name: string }[] = [
  { theme: Theme.ThemeSystem, name: "Same as the system" },
  { theme: Theme.ThemeLight, name: "Light" },
  { theme: Theme.ThemeDark, name: "Dark" },
];

/** Chooses light, dark or the system's choice. */
export function ThemePicker() {
  const { settings, update } = useSettings();
  return (
    <Select
      value={settings.theme}
      onValueChange={(value) => {
        const picked = themes.find((t) => (t.theme as string) === value);
        if (picked) update({ theme: picked.theme }).catch(reportError);
      }}
    >
      <SelectTrigger aria-label="Theme" className="w-52 max-w-full" />
      <SelectContent>
        {themes.map(({ theme, name }) => (
          <SelectItem key={theme} value={theme}>
            {name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
