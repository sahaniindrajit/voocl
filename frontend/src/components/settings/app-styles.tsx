import { PlusIcon, XIcon } from "@phosphor-icons/react";
import { useRef } from "react";
import { AppIcon } from "@/components/app-icon";
import { Row } from "@/components/page";
import { RowActions } from "@/components/row-actions";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger } from "@/components/ui/select";
import { Tooltip } from "@/components/ui/tooltip";
import { useFocusLater } from "@/hooks/use-focus-later";
import { useOpenApps } from "@/hooks/use-open-apps";
import { Style, useSettings } from "@/hooks/use-settings";
import { styleNames } from "@/lib/names";
import { reportError } from "@/lib/report-error";
import { undoToast } from "@/lib/undo-toast";

const styles = [Style.StyleRaw, Style.StyleClean, Style.StyleFormal] as const;

function useAppStyles() {
  const { settings, update } = useSettings();
  const chosen = settings.appStyles ?? [];
  const save = async (appStyles: typeof chosen) => {
    try {
      await update({ appStyles });
    } catch (error) {
      reportError(error);
    }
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
  const focusLater = useFocusLater();
  const remove = (at: number) => {
    const left = chosen.filter((_, i) => i !== at);
    // Named by how many rows are left too, so it's only found once this one is gone.
    const next = Math.min(at, left.length - 1);
    focusLater(
      left.length === 0 ? "[data-add-app='0']" : `[data-app-row="${placeOf(next, left)}"]`,
    );
    void save(left);
    const name = chosen[at]?.name ?? "";
    undoToast(
      `Removed ${name}`,
      () => save(chosen),
      () => document.querySelector<HTMLElement>(`[data-app-row="${placeOf(at, chosen)}"]`),
    );
  };
  return (
    <>
      {chosen.map(({ app, name, style }, i) => (
        <Row key={app} className={`group ${appRow}`}>
          <AppIcon name={name} />
          <h3 className="mr-auto min-w-0 truncate font-medium">{name}</h3>
          <Select
            value={style}
            disabled={disabled}
            onValueChange={(value) => {
              const next = styles.find((s) => (s as string) === value);
              if (next) void save(chosen.map((c) => (c.app === app ? { ...c, style: next } : c)));
            }}
          >
            <SelectTrigger
              data-app-row={placeOf(i, chosen)}
              aria-label={`Style in ${name}`}
              className="w-40 scroll-my-14"
            />
            <SelectContent>
              {styles.map((s) => (
                <SelectItem key={s} value={s}>
                  {styleNames[s]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <RowActions className="-mr-2">
            <Tooltip label={`Remove ${name}`}>
              <Button
                variant="icon"
                disabled={disabled}
                className="enabled:hover:bg-live-tint enabled:hover:text-live"
                aria-label={`Remove ${name}`}
                onClick={() => {
                  remove(i);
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
        <AddApp
          disabled={disabled}
          // Its style is what to choose next.
          onAdd={() => {
            focusLater(`[data-app-row="${String(chosen.length)}/${String(chosen.length + 1)}"]`);
          }}
        />
      </Row>
    </>
  );
}

/** A row's place, as a name for its select. */
const placeOf = (i: number, all: unknown[]) => `${String(i)}/${String(all.length)}`;

/** An app's row, and the one to add one, as tall as each other. */
const appRow = "flex min-h-15 items-center gap-3";

/** The last row's button: quiet, as the other buttons in rows. */
const addLook =
  "h-8 w-auto shrink-0 gap-1.5 border-transparent bg-fill px-3 text-md font-medium data-[placeholder]:text-ink enabled:hover:border-transparent enabled:hover:bg-fill-hover [&>svg:last-child]:hidden";

/** Adds an app from the ones that are open. */
function AddApp({ disabled = false, onAdd }: { disabled?: boolean; onAdd: () => void }) {
  const added = useRef(false);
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
        if (picked === undefined) return;
        added.current = true;
        onAdd();
        void save([...chosen, { app: picked.app, name: picked.name, style }]);
      }}
    >
      <SelectTrigger
        data-add-app={chosen.length}
        aria-label="Add an app style"
        className={addLook}
        placeholder="Add an app"
        icon={<PlusIcon className="size-4" weight="bold" aria-hidden="true" />}
      />
      <SelectContent
        className="w-64"
        align="end"
        onCloseAutoFocus={(e) => {
          if (added.current) e.preventDefault();
          added.current = false;
        }}
      >
        {others.length === 0 && (
          <p className="px-3 py-1.5 text-md text-pencil">Open the app first, then look here.</p>
        )}
        {others.map(({ app, name, picture }) => (
          <SelectItem
            key={app}
            value={app}
            before={<AppIcon name={name} picture={picture} className="size-6" />}
          >
            {name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
