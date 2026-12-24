import { AppWindowIcon } from "@phosphor-icons/react";
import { cn } from "cn";
import { appLook } from "@/lib/apps";

type AppIconProps = {
  /** The app's name. Empty where it isn't known. */
  name: string;
  /** For its size: 28 px by default. */
  className?: string;
};

/**
 * An app as a small tile: its glyph in white on its color, or its first
 * letter. The app's name is always next to it, so it's hidden from screen
 * readers.
 */
export function AppIcon({ name, className }: AppIconProps) {
  const look = appLook(name);
  const unknown = "letter" in look && look.letter === "";
  return (
    <span
      aria-hidden="true"
      style={unknown ? undefined : { backgroundColor: look.color }}
      className={cn(
        "grid size-7 shrink-0 place-items-center rounded-md text-white shadow-[inset_0_0_0_1px_rgb(255_255_255/0.14)] [&_svg]:size-[62%]",
        unknown && "bg-wash text-pencil",
        className,
      )}
    >
      {"icon" in look ? (
        <look.icon weight={look.lines === true ? "bold" : "fill"} />
      ) : unknown ? (
        <AppWindowIcon weight="fill" />
      ) : (
        <span className="text-sm leading-none font-semibold">{look.letter}</span>
      )}
    </span>
  );
}
