import { cn } from "cn";
import { RadioGroup as RadioGroupPrimitive } from "radix-ui";
import { Theme, useSettings } from "@/hooks/use-settings";
import { reportError } from "@/lib/report-error";

const themes = [
  { theme: Theme.ThemeSystem, name: "System" },
  { theme: Theme.ThemeLight, name: "Light" },
  { theme: Theme.ThemeDark, name: "Dark" },
] as const;

/** Chooses light, dark or the system's choice, each shown as a small window. */
export function ThemePicker() {
  const { settings, update } = useSettings();
  return (
    <RadioGroupPrimitive.Root
      aria-label="Theme"
      value={settings.theme}
      className="flex gap-3"
      onValueChange={(value) => {
        const picked = themes.find((t) => (t.theme as string) === value);
        if (picked) update({ theme: picked.theme }).catch(reportError);
      }}
    >
      {themes.map(({ theme, name }) => (
        <RadioGroupPrimitive.Item
          key={theme}
          value={theme}
          className="group/theme w-26 rounded-md text-sm font-medium text-pencil transition-colors hover:text-ink data-[state=checked]:text-ink"
        >
          <span className="relative block h-16 overflow-hidden rounded-[10px] border border-line transition-[border-color,box-shadow] group-hover/theme:border-control group-data-[state=checked]/theme:border-leaf group-data-[state=checked]/theme:shadow-[0_0_0_1px_var(--leaf)]">
            {theme === Theme.ThemeSystem ? (
              <>
                <MiniWindow theme="light" />
                <MiniWindow
                  theme="dark"
                  className="[clip-path:polygon(62%_0,100%_0,100%_100%,38%_100%)]"
                />
              </>
            ) : (
              <MiniWindow theme={theme === Theme.ThemeDark ? "dark" : "light"} />
            )}
          </span>
          <span className="mt-1.5 block">{name}</span>
        </RadioGroupPrimitive.Item>
      ))}
    </RadioGroupPrimitive.Root>
  );
}

/** The app's window, tiny, in a theme: the frame, the page and a few lines on it. */
function MiniWindow({ theme, className }: { theme: "light" | "dark"; className?: string }) {
  return (
    <span
      aria-hidden="true"
      data-theme={theme}
      className={cn("absolute inset-0 flex bg-frame p-1", className)}
    >
      <span className="flex w-1/4 flex-col gap-1 pt-1.5 pl-1">
        <span className="h-1 w-3 rounded-full bg-white/60" />
        <span className="h-1 w-4 rounded-full bg-white/25" />
        <span className="h-1 w-3.5 rounded-full bg-white/25" />
      </span>
      <span className="flex flex-1 flex-col gap-1.5 rounded-[6px] bg-page p-1.5">
        <span className="h-1 w-6 rounded-full bg-ink" />
        <span className="flex flex-1 items-center justify-center gap-[3px] rounded-[4px] bg-tint">
          {[0.35, 0.7, 1, 0.5, 0.3].map((height) => (
            <span
              key={height}
              style={{ height: `${String(height * 16)}px` }}
              className="w-[3px] rounded-full bg-voice"
            />
          ))}
        </span>
      </span>
    </span>
  );
}
