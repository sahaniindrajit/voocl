import { ChevronDown } from "lucide-react";
import type { ReactNode } from "react";
import { Keys } from "@/components/keys";
import { Button } from "@/components/ui/button";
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
};

/** A menu that replaces all shortcuts at once. */
export function ShortcutPresets({ label = "Presets", children }: ShortcutPresetsProps) {
  const { applyShortcutPreset } = useSettings();
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost">
          {label}
          <ChevronDown />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="min-w-64">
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
