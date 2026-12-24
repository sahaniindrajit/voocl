import { CaretDownIcon } from "@phosphor-icons/react";
import type { ReactNode } from "react";
import { Keys } from "@/components/keys";
import { disclosureTrigger } from "@/components/ui/disclosure";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useSettings } from "@/hooks/use-settings";
import { reportError } from "@/lib/report-error";
import { keys } from "@/lib/shortcuts";

const presets = [
  { preset: "voocl", name: "Voocl default", pushToTalk: "Ctrl+Alt" },
  { preset: "wispr", name: "Control and Windows keys", pushToTalk: "Ctrl+Win" },
] as const;

type ShortcutPresetsProps = {
  /** What the button says. */
  label?: string;
  /** More items, above the presets. */
  children?: ReactNode;
  /** Where the menu lines up with the button: start under a column, end in a title's line. */
  align?: "start" | "end";
  /** Off for now, such as while the setup asks which keys to use. */
  disabled?: boolean;
};

/**
 * A menu that replaces all shortcuts at once. Its button looks like a
 * disclosure's: a label with a chevron, on the column's edge.
 */
export function ShortcutPresets({
  label = "Use a preset",
  children,
  align = "end",
  disabled = false,
}: ShortcutPresetsProps) {
  const { applyShortcutPreset } = useSettings();
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger
        disabled={disabled}
        className={`${disclosureTrigger} disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:text-pencil`}
      >
        {label}
        <CaretDownIcon aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent className="min-w-64" align={align}>
        {children}
        <DropdownMenuLabel>Set all shortcuts</DropdownMenuLabel>
        {presets.map(({ preset, name, pushToTalk }) => (
          <DropdownMenuItem
            key={preset}
            onSelect={() => {
              applyShortcutPreset(preset).catch(reportError);
            }}
          >
            <span className="mr-auto">{name}</span>
            <Keys shortcut={keys(pushToTalk)} />
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
