import { cn } from "cn";

/**
 * How large keys look: plain, waiting to be pressed (neutral, on a quiet
 * fill), pressed right (a green outline and tint) or pressed, but other keys
 * than expected (neutral like waiting keys: nothing about them is right yet).
 */
export type KeysTone = "plain" | "waiting" | "done" | "other";

type KeysProps = {
  /** A shortcut as Voocl shows it, such as "Ctrl + Alt". */
  shortcut: string;
  /**
   * sm (21 px, 12 px) in running text and the sidebar, md (24 px) in instructions, em (24 px,
   * 15 px, centered on the text and down 1 px) in headings, lg (52 px) in the setup.
   */
  size?: "sm" | "md" | "em" | "lg";
  tone?: KeysTone;
  /** For small keys in secondary text: their letters take its color. */
  muted?: boolean;
  /** Large keys being held right now, by their names as shown: each turns green. */
  lit?: string[];
  className?: string;
};

// Large keys are flat: a 1.5 px outline and a 2 px bottom edge, nothing else.
const tones: Record<KeysTone, string> = {
  plain: "border-field",
  waiting: "border-line bg-wash",
  done: "animate-[key-press_220ms_ease-out] border-ok bg-[color-mix(in_oklab,var(--ok)_10%,var(--paper))]",
  other: "border-line bg-wash",
};

/** A large key held down while waiting: green, as it will be once the shortcut is done. */
const held = "border-ok bg-[color-mix(in_oklab,var(--ok)_10%,var(--paper))]";

/** A shortcut drawn as keyboard keys. Of several, the first one. */
export function Keys({
  shortcut,
  size = "sm",
  tone = "plain",
  muted = false,
  lit = [],
  className,
}: KeysProps) {
  const first = shortcut.split(" or ")[0] ?? "";
  const keys = first.split(/\s*\+\s*/).filter((k) => k !== "");
  return (
    <span
      className={cn(
        "inline-flex items-center",
        "align-middle",
        size === "em" && "translate-y-px",
        size === "lg" ? "gap-2.5" : "gap-1",
        className,
      )}
    >
      {keys.map((key, i) => (
        <kbd
          key={`${key}-${String(i)}`}
          data-held={size === "lg" && lit.includes(key) ? "" : undefined}
          className={cn(
            "inline-grid place-items-center border border-line bg-paper font-sans whitespace-nowrap",
            size === "sm" &&
              cn(
                "h-[21px] min-w-[21px] rounded-[5px] border-b-2 px-1.5 text-xs leading-none font-medium",
                muted ? "text-pencil" : "text-ink",
              ),
            size === "md" &&
              "h-6 min-w-6 rounded-sm border-b-2 px-1.5 text-sm leading-none font-semibold text-ink",
            size === "em" &&
              "h-6 min-w-6 rounded-sm border-b-2 px-1.5 text-base leading-none font-semibold text-ink",
            size === "lg" &&
              cn(
                "h-13 min-w-14 rounded-lg border-[1.5px] border-b-2 px-4.5 text-lg font-semibold text-ink transition-[border-color,background-color] duration-150",
                tone === "waiting" && lit.includes(key) ? held : tones[tone],
              ),
          )}
        >
          {key}
        </kbd>
      ))}
    </span>
  );
}
