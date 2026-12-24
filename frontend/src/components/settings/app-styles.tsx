import { Plus, X } from "lucide-react";
import { rowActions } from "@/components/row-actions";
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

/**
 * The apps with another style, then a row to add one, as tall as theirs:
 * "No apps yet" on its left while there's none, and "+ Add an app" where the
 * selects are. Their selects are 240 px and end where every other select
 * does; the remove button shows on hover or focus, left of the select and out
 * of the layout, so the column never moves.
 */
export function AppStyles({ disabled = false }: { disabled?: boolean }) {
  const { chosen, save } = useAppStyles();
  return (
    <>
      {chosen.map(({ app, name, style }) => (
        <Row key={app} className={`group relative ${appRow}`}>
          <h3 className="mr-auto min-w-0 truncate">{name}</h3>
          {/* Shown when the row is pointed at or reached with the keyboard, like other lists. */}
          <div className={`absolute top-1/2 right-[16.75rem] -translate-y-1/2 ${rowActions}`}>
            <Tooltip label="Remove">
              <Button
                variant="icon"
                disabled={disabled}
                className="enabled:hover:bg-live/10 enabled:hover:text-live"
                aria-label={`Use the normal style in ${name}`}
                onClick={() => {
                  save(chosen.filter((c) => c.app !== app));
                }}
              >
                <X />
              </Button>
            </Tooltip>
          </div>
          <Select
            value={style}
            disabled={disabled}
            onValueChange={(value) => {
              const next = styles.find((s) => (s as string) === value);
              if (next) save(chosen.map((c) => (c.app === app ? { ...c, style: next } : c)));
            }}
          >
            <SelectTrigger aria-label={`Style in ${name}`} className="w-60" />
            <SelectContent>
              {styles.map((s) => (
                <SelectItem key={s} value={s}>
                  {styleNames[s]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Row>
      ))}
      <Row className={appRow}>
        {chosen.length === 0 && <p className="mr-auto text-pencil">No apps yet</p>}
        <AddApp disabled={disabled} />
      </Row>
    </>
  );
}

/** An app's row, and the one to add one: 60 px, its controls on the right. */
const appRow = "flex min-h-[3.75rem] items-center justify-end gap-6";

/**
 * The last row's button: an outlined 32 px button, like Add word. Off, the
 * outline and the label step back to the line and pencil.
 */
const addLook =
  "h-8 w-auto shrink-0 gap-1.5 px-3 text-md font-medium data-[placeholder]:text-ink enabled:hover:border-control enabled:hover:bg-wash disabled:border-line disabled:shadow-none disabled:data-[placeholder]:text-pencil [&>svg:last-child]:hidden";

/** Adds an app from the ones that are open: an outlined button in the list's last row. */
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
