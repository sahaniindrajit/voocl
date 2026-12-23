import { cn } from "cn";

/**
 * How large keys look: plain, waiting to be pressed (plain; a pulsing dot next
 * to them says so), pressed right (a green outline and a crisp ring) or
 * pressed, but other keys than expected (the same in a neutral grey).
 */
export type KeysTone = "plain" | "waiting" | "done" | "other";

type KeysProps = {
  /** A shortcut as Voocl shows it, such as "Ctrl + Alt". */
  shortcut: string;
  /**
   * sm (21 px) in running text, md (24 px) in instructions, em (0.8 of the
   * text, a little lowered) in headings, lg (52 px) in the setup.
   */
  size?: "sm" | "md" | "em" | "lg";
  tone?: KeysTone;
  /** For small keys in secondary text: their letters take its color. */
  muted?: boolean;
  className?: string;
};

// Keys are flat: a 1 px outline and a 2 px bottom edge. A state colors both
// and adds a 2 px ring with no blur.
const tones: Record<KeysTone, string> = {
  plain: "",
  waiting: "",
  done: "animate-pop border-ok ring-2 ring-ok/25 ring-offset-0",
  other: "border-control ring-2 ring-line",
};

/** A shortcut drawn as keyboard keys. Of several, the first one. */
export function Keys({
  shortcut,
  size = "sm",
  tone = "plain",
  muted = false,
  className,
}: KeysProps) {
  const first = shortcut.split(" or ")[0] ?? "";
  const keys = first.split(/\s*\+\s*/).filter((k) => k !== "");
  return (
    <span
      className={cn(
        "inline-flex items-center",
        size === "em" ? "align-[-0.1em]" : "align-middle",
        size === "lg" ? "gap-2.5" : "gap-1",
        className,
      )}
    >
      {keys.map((key, i) => (
        <kbd
          key={`${key}-${String(i)}`}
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
              "h-[1.5em] min-w-[1.5em] rounded-sm border-b-2 px-[0.4em] align-[-0.1em] text-[0.8em] leading-none font-semibold text-ink",
            size === "lg" &&
              cn(
                "h-13 min-w-14 rounded-lg border-b-2 border-edge px-4.5 text-lg font-semibold text-ink transition-[border-color,box-shadow] duration-200",
                tones[tone],
              ),
          )}
        >
          {key}
        </kbd>
      ))}
    </span>
  );
}
