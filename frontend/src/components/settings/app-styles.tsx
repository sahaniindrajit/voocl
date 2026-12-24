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
 * The apps with another style. Their selects are 240 px and end where every
 * other select does; the remove button shows on hover or focus, left of the
 * select and out of the layout, so the column never moves.
 */
export function AppStyles({ disabled = false }: { disabled?: boolean }) {
  const { chosen, save } = useAppStyles();
  if (chosen.length === 0) return null;
  return (
    <section aria-label="Styles for apps">
      {chosen.map(({ app, name, style }) => (
        <Row key={app} className="group relative flex min-h-[3.75rem] items-center gap-6">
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
            <SelectTrigger aria-label={`Style in ${name}`} className="w-60 disabled:opacity-50" />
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
    </section>
  );
}

const looks = {
  /** On the right of the section's title. */
  quiet:
    "-mr-2.5 h-8 w-auto gap-1.5 border-transparent bg-transparent px-2.5 shadow-none text-md font-medium text-pencil enabled:hover:border-transparent enabled:hover:bg-wash enabled:hover:text-ink data-[placeholder]:text-pencil disabled:opacity-50 [&>svg:last-child]:hidden",
  /** Inside the empty list's row: a small outlined button. */
  button:
    "h-8 w-auto shrink-0 gap-1.5 px-3 text-md font-medium data-[placeholder]:text-ink enabled:hover:bg-wash disabled:opacity-50 [&>svg:last-child]:hidden",
};

/** Adds an app from the ones that are open, as a quiet button or, in an empty list, a small one. */
export function AddApp({
  disabled = false,
  look = "quiet",
}: {
  disabled?: boolean;
  look?: keyof typeof looks;
}) {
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
        className={looks[look]}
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
