import { PlusIcon, XIcon } from "@phosphor-icons/react";
import { AppIcon } from "@/components/app-icon";
import { Row } from "@/components/page";
import { RowActions } from "@/components/row-actions";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger } from "@/components/ui/select";
import { Tooltip } from "@/components/ui/tooltip";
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

/**
 * The apps with another style, each with its icon, its style and a button
 * that goes back to the normal one, then a row to add one: "No apps yet" on
 * its left while there's none, and "+ Add an app" on its right.
 */
export function AppStyles({ disabled = false }: { disabled?: boolean }) {
  const { chosen, save } = useAppStyles();
  return (
    <>
      {chosen.map(({ app, name, style }) => (
        <Row key={app} className={`group ${appRow}`}>
          <AppIcon name={name} />
          <h3 className="mr-auto min-w-0 truncate font-medium">{name}</h3>
          <Select
            value={style}
            disabled={disabled}
            onValueChange={(value) => {
              const next = styles.find((s) => (s as string) === value);
              if (next) save(chosen.map((c) => (c.app === app ? { ...c, style: next } : c)));
            }}
          >
            <SelectTrigger aria-label={`Style in ${name}`} className="w-40" />
            <SelectContent>
              {styles.map((s) => (
                <SelectItem key={s} value={s}>
                  {styleNames[s]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <RowActions className="-mr-2">
            <Tooltip label="Remove">
              <Button
                variant="icon"
                disabled={disabled}
                className="enabled:hover:bg-live-tint enabled:hover:text-live"
                aria-label={`Use the normal style in ${name}`}
                onClick={() => {
                  save(chosen.filter((c) => c.app !== app));
                }}
              >
                <XIcon />
              </Button>
            </Tooltip>
          </RowActions>
        </Row>
      ))}
      <Row className={`${appRow} justify-end`}>
        {chosen.length === 0 && <p className="mr-auto text-pencil">No apps yet</p>}
        <AddApp disabled={disabled} />
      </Row>
    </>
  );
}

/** An app's row, and the one to add one, as tall as each other. */
const appRow = "flex min-h-15 items-center gap-3";

/** The last row's button: quiet, as the other buttons in rows. */
const addLook =
  "h-8 w-auto shrink-0 gap-1.5 border-transparent bg-wash px-3 text-md font-medium data-[placeholder]:text-ink enabled:hover:border-transparent enabled:hover:bg-[color-mix(in_oklab,var(--wash),var(--ink)_7%)] [&>svg:last-child]:hidden";

/** Adds an app from the ones that are open. */
function AddApp({ disabled = false }: { disabled?: boolean }) {
  const { chosen, save, style } = useAppStyles();
  const { apps, reload } = useOpenApps();
  const others = apps.filter(({ app }) => !chosen.some((c) => c.app === app));
  return (
    <Select
      value=""
      disabled={disabled}
      onOpenChange={(open) => {
        if (open) void reload();
      }}
      onValueChange={(value) => {
        const picked = others.find(({ app }) => app === value);
        if (picked) save([...chosen, { ...picked, style }]);
      }}
    >
      <SelectTrigger
        aria-label="Add an app style"
        className={addLook}
        placeholder="Add an app"
        icon={<PlusIcon className="size-4" weight="bold" aria-hidden="true" />}
      />
      <SelectContent className="w-64" align="end">
        {others.length === 0 && (
          <p className="px-3 py-1.5 text-md text-pencil">Open the app first, then look here.</p>
        )}
        {others.map(({ app, name }) => (
          <SelectItem key={app} value={app} before={<AppIcon name={name} className="size-6" />}>
            {name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
