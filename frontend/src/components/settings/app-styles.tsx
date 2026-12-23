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
export function AppStyles({ disabled = false }: { disabled?: boolean }) {
  const { chosen, save } = useAppStyles();
  if (chosen.length === 0) return null;
  return (
    <section aria-label="Styles for apps">
      {chosen.map(({ app, name, style }) => (
        <Row key={app} className={`flex items-center gap-3 ${disabled ? "opacity-55" : ""}`}>
          <h3 className="mr-auto min-w-0 truncate">{name}</h3>
          <Select
            value={style}
            disabled={disabled}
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
        </Row>
      ))}
    </section>
  );
}

type AddAppProps = {
  /**
   * While no app has a style: the whole row is the button, outlined with
   * dashes, instead of a quiet button next to the section's title.
   */
  empty?: boolean;
  disabled?: boolean;
};

const quiet =
  "-mr-2.5 h-8 w-auto gap-1.5 border-transparent bg-transparent px-2.5 shadow-none text-md font-medium text-pencil hover:border-transparent hover:bg-wash hover:text-ink data-[placeholder]:text-pencil [&>svg:last-child]:hidden";
const dashed =
  "h-12 w-full justify-center gap-1.5 rounded-lg border-dashed bg-transparent shadow-none border-field text-md font-medium text-link hover:border-leaf hover:bg-leaf/[0.04] data-[placeholder]:text-link disabled:cursor-not-allowed disabled:opacity-55 disabled:hover:border-field disabled:hover:bg-transparent [&>span]:flex-none [&>svg:last-child]:hidden";

/** Adds an app from the ones that are open. */
export function AddApp({ empty = false, disabled = false }: AddAppProps) {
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
        className={empty ? dashed : quiet}
        placeholder={empty ? "Add an app style" : "Add an app"}
        icon={<Plus className="size-4" aria-hidden="true" />}
      />
      <SelectContent className="w-64" align={empty ? "center" : "end"}>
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
