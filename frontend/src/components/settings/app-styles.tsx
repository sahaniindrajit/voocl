import { X } from "lucide-react";
import { Row } from "@/components/page";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger } from "@/components/ui/select";
import { useOpenApps } from "@/hooks/use-open-apps";
import { Style, useSettings } from "@/hooks/use-settings";
import { styleNames } from "@/lib/names";
import { reportError } from "@/lib/report-error";

const styles = [Style.StyleRaw, Style.StyleClean, Style.StyleFormal] as const;

/** Chooses another style for some apps. */
export function AppStyles() {
  const { settings, update } = useSettings();
  const { apps, reload } = useOpenApps();
  const chosen = settings.appStyles ?? [];
  const others = apps.filter(({ app }) => !chosen.some((c) => c.app === app));

  const save = (appStyles: typeof chosen) => {
    update({ appStyles }).catch(reportError);
  };

  return (
    <section aria-label="Styles for apps">
      {chosen.map(({ app, name, style }) => (
        <Row key={app} className="flex items-center gap-3">
          <h3 className="mr-auto min-w-0 truncate font-medium">{name}</h3>
          <Select
            value={style}
            onValueChange={(value) => {
              const next = styles.find((s) => (s as string) === value);
              if (next) save(chosen.map((c) => (c.app === app ? { ...c, style: next } : c)));
            }}
          >
            <SelectTrigger aria-label={`Style in ${name}`} className="w-36" />
            <SelectContent>
              {styles.map((s) => (
                <SelectItem key={s} value={s}>
                  {styleNames[s]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button
            variant="icon"
            className="hover:bg-live/10 hover:text-live"
            aria-label={`Use the normal style in ${name}`}
            title="Remove"
            onClick={() => {
              save(chosen.filter((c) => c.app !== app));
            }}
          >
            <X />
          </Button>
        </Row>
      ))}
      <Row className="flex items-center gap-3">
        <Select
          value=""
          onOpenChange={(open) => {
            if (open) void reload();
          }}
          onValueChange={(value) => {
            const picked = others.find(({ app }) => app === value);
            if (picked) save([...chosen, { ...picked, style: settings.style }]);
          }}
        >
          <SelectTrigger
            aria-label="Add an app"
            className="w-auto gap-2 border-transparent px-2 font-medium text-link hover:border-transparent hover:bg-leaf/[0.06] data-[placeholder]:text-link [&>svg]:hidden"
            placeholder="+ Add an app"
          />
          <SelectContent className="w-64">
            {others.length === 0 && (
              <p className="px-3 py-1.5 text-pencil">Open the app first, then look here.</p>
            )}
            {others.map(({ app, name }) => (
              <SelectItem key={app} value={app}>
                {name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Row>
    </section>
  );
}
