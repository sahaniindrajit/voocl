import { cn } from "cn";

/**
 * How large keys look: plain, waiting to be pressed (neutral), pressed right (filled) or pressed, but other keys than expected
 * (neutral like waiting keys: nothing about them is right yet).
 */
export type KeysTone = "plain" | "waiting" | "done" | "other";

type KeysProps = {
  /** A shortcut as Voocl shows it, such as "Ctrl + Alt". */
  shortcut: string;
  /**
   * Three sizes: sm (20 px, 12 px) in running text and the sidebar, md (24 px,
   * 13 px) in instructions, lg (64 px, 20 px; 80 px and 24 px in a tall window) in the setup's practice. In a
   * heading, em: 26 px, 0.8 em of the heading, centered on its x-height.
   */
  size?: "sm" | "md" | "em" | "lg";
  tone?: KeysTone;
  /** For keys in secondary text, small or in a heading: their letters take its color. */
  muted?: boolean;
  /** Without an outline, inside a field that has one. */
  flat?: boolean;
  /** Large keys being held right now, by their names as shown: each fills. */
  lit?: string[];
  className?: string;
};

/** A large key pressed right: filled with ink. */
const pressed = "border-accent bg-accent text-on-accent dark:bg-accent";

/** Held down while waiting: filled, and a pixel lower, as a pressed key is. */
const held = `${pressed} translate-y-px`;

const tones: Record<KeysTone, string> = {
  plain: "bg-paper",
  waiting: "bg-paper",
  done: `${pressed} animate-[key-press_220ms_ease-out]`,
  other: "bg-paper",
};

/** A shortcut drawn as keyboard keys. Of several, the first one. */
export function Keys({
  shortcut,
  size = "sm",
  tone = "plain",
  muted = false,
  flat = false,
  lit = [],
  className,
}: KeysProps) {
  const first = shortcut.split(" or ")[0] ?? "";
  const keys = first.split(/\s*\+\s*/).filter((k) => k !== "");
  return (
    <span
      className={cn(
        "inline-flex items-center align-middle",
        size === "lg" ? "gap-2.5" : "gap-1",
        // Its letters on the baseline of the text it's in.
        (size === "sm" || size === "em") && "relative top-px",
        className,
      )}
    >
      {keys.map((key, i) => (
        <kbd
          key={`${key}-${String(i)}`}
          data-held={size === "lg" && lit.includes(key) ? "" : undefined}
          className={cn(
            "inline-grid place-items-center font-sans whitespace-nowrap",
            flat
              ? "bg-fill"
              : "border border-b-2 border-line bg-paper dark:border-white/15 dark:bg-white/[0.07]",
            size === "sm" &&
              cn(
                "h-5 min-w-5 rounded-sm px-1.5 text-xs leading-none font-medium",
                muted ? "text-pencil" : "text-ink",
              ),
            size === "md" &&
              "h-6 min-w-6 rounded-sm px-1.5 text-sm leading-none font-semibold text-ink",
            size === "em" &&
              cn(
                "h-[26px] min-w-[26px] rounded-sm px-1.5 text-[0.8em] leading-none font-semibold",
                muted ? "text-pencil" : "text-ink",
              ),
            size === "lg" &&
              cn(
                "h-16 min-w-17 rounded-lg border-[1.5px] border-b-[3px] px-5 text-lg leading-none font-semibold text-ink transition-[border-color,background-color,color,transform] duration-150 tall:h-20 tall:min-w-22 tall:px-6 tall:text-[1.5rem]",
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
