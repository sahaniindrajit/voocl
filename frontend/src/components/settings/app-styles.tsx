import { Plus, X } from "lucide-react";
import { Row } from "@/components/page";
import { Button } from "@/components/ui/button";
import { Tooltip } from "@/components/ui/tooltip";
import { Select, SelectContent, SelectItem, SelectTrigger } from "@/components/ui/select";
import { useOpenApps } from "@/hooks/use-open-apps";
import { Style, useSettings } from "@/hooks/use-settings";
import { styleNames } from "@/lib/names";
import { reportError } from "@/lib/report-error";

const styles = [Style.StyleRaw, Style.StyleClean, Style.StyleFormal] as const;

function useAppStyles() {
  const { settings, update } = useSettings();
  const chosen = settings.appStyles ?? [];
  const save = (appStyles: typeof chosen) => {
    update({ appStyles }).catch(reportError);
  };
  return { chosen, save, style: settings.style };
}

/** The apps with another style. Empty until one is added. */
export function AppStyles() {
  const { chosen, save } = useAppStyles();
  if (chosen.length === 0) return null;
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
          <Tooltip label="Remove">
            <Button
              variant="icon"
              className="enabled:hover:bg-live/10 enabled:hover:text-live"
              aria-label={`Use the normal style in ${name}`}
              onClick={() => {
                save(chosen.filter((c) => c.app !== app));
              }}
            >
              <X />
            </Button>
          </Tooltip>
        </Row>
      ))}
    </section>
  );
}

/** Adds an app from the ones that are open. */
export function AddApp() {
  const { chosen, save, style } = useAppStyles();
  const { apps, reload } = useOpenApps();
  const others = apps.filter(({ app }) => !chosen.some((c) => c.app === app));
  return (
    <Select
      value=""
      onOpenChange={(open) => {
        if (open) void reload();
      }}
      onValueChange={(value) => {
        const picked = others.find(({ app }) => app === value);
        if (picked) save([...chosen, { ...picked, style }]);
      }}
    >
      <SelectTrigger
        aria-label="Add an app"
        className="-mr-2.5 h-8 w-auto gap-1.5 border-transparent px-2.5 text-sm font-medium text-pencil hover:border-transparent hover:bg-wash hover:text-ink data-[placeholder]:text-pencil [&>svg:last-child]:hidden"
        placeholder="Add an app"
        icon={<Plus className="size-4" aria-hidden="true" />}
      />
      <SelectContent className="w-64" align="end">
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
  );
}
