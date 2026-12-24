import { CaretDownIcon } from "@phosphor-icons/react";
import type { ReactNode } from "react";
import { Keys } from "@/components/keys";
import { buttonVariants } from "@/components/ui/button";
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
import { undoToast } from "@/lib/undo-toast";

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
 * A menu that replaces all shortcuts at once: a label with a chevron.
 */
export function ShortcutPresets({
  label = "Presets",
  children,
  align = "end",
  disabled = false,
}: ShortcutPresetsProps) {
  const { settings, applyShortcutPreset, update } = useSettings();
  const { shortcuts } = settings;
  const apply = (preset: (typeof presets)[number]["preset"]) => {
    applyShortcutPreset(preset).then(() => {
      undoToast(
        "All shortcuts changed",
        () => update({ shortcuts }),
        () => document.querySelector<HTMLElement>("[data-presets]"),
      );
    }, reportError);
  };
  // On a group's line it's a button like the others there; under a card, a quiet label.
  const look = label === "Presets" ? buttonVariants({ variant: "secondary" }) : disclosureTrigger;
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger
        data-presets=""
        disabled={disabled}
        aria-label={label === "Presets" ? "Shortcut presets" : undefined}
        className={`${look} shrink-0 whitespace-nowrap disabled:cursor-not-allowed disabled:opacity-50 [&_svg]:size-3.5`}
      >
        {label}
        <CaretDownIcon weight="bold" aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        className="min-w-64"
        align={align}
        // Never past the page's column on the right.
        collisionPadding={{ right: 48 }}
      >
        {children}
        <DropdownMenuLabel>Set all shortcuts</DropdownMenuLabel>
        {presets.map(({ preset, name, pushToTalk }) => (
          <DropdownMenuItem
            key={preset}
            onSelect={() => {
              apply(preset);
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
