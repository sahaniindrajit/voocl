import { cn } from "cn";

/**
 * How large keys look: plain, waiting to be pressed (neutral, on a quiet
 * fill), pressed right (green) or pressed, but other keys than expected
 * (neutral like waiting keys: nothing about them is right yet).
 */
export type KeysTone = "plain" | "waiting" | "done" | "other";

type KeysProps = {
  /** A shortcut as Voocl shows it, such as "Ctrl + Alt". */
  shortcut: string;
  /**
   * Three sizes: sm (20 px, 12 px) in running text and the sidebar, md (24 px,
   * 13 px) in instructions, lg (52 px, 20 px) in the setup's practice. In a
   * heading, em: 26 px, 0.8 em of the heading, centered on its x-height.
   */
  size?: "sm" | "md" | "em" | "lg";
  tone?: KeysTone;
  /** For small keys in secondary text: their letters take its color. */
  muted?: boolean;
  /** Filled chips without an outline, as inside a shortcut field. */
  chip?: boolean;
  /** Large keys being held right now, by their names as shown: each turns green. */
  lit?: string[];
  className?: string;
};

/**
 * A large key pressed right: in light a 14% tint of the logo's green with a
 * 2 px green outline (1.5 px and a half-pixel inset ring, so the key keeps
 * its size), in dark a mint tint, mint letters and a 1.5 px outline.
 */
const green =
  "border-brand bg-[color-mix(in_oklab,var(--brand)_14%,var(--paper))] shadow-[inset_0_0_0_0.5px_var(--brand)] dark:border-brand-ink dark:bg-[rgb(134_227_180/0.12)] dark:text-brand-ink dark:shadow-none";

/** Held down while waiting: green, and a pixel lower, as a pressed key is. */
const held = `${green} translate-y-px`;

const tones: Record<KeysTone, string> = {
  plain: "bg-paper",
  waiting: "bg-wash",
  done: `${green} animate-[key-press_220ms_ease-out]`,
  other: "bg-wash",
};

/** A shortcut drawn as keyboard keys. Of several, the first one. */
export function Keys({
  shortcut,
  size = "sm",
  tone = "plain",
  muted = false,
  chip = false,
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
        className,
      )}
    >
      {keys.map((key, i) => (
        <kbd
          key={`${key}-${String(i)}`}
          data-held={size === "lg" && lit.includes(key) ? "" : undefined}
          className={cn(
            "inline-grid place-items-center font-sans whitespace-nowrap",
            chip
              ? "h-5 min-w-5 rounded-[4px] bg-ink/[0.08] px-1.5 text-xs leading-none font-medium text-ink dark:bg-white/[0.08]"
              : "border border-b-2 border-line bg-paper",
            !chip &&
              size === "sm" &&
              cn(
                "h-5 min-w-5 rounded-[5px] px-1.5 text-xs leading-none font-medium",
                muted ? "text-pencil" : "text-ink",
              ),
            !chip &&
              size === "md" &&
              "h-6 min-w-6 rounded-sm px-1.5 text-sm leading-none font-semibold text-ink",
            !chip &&
              size === "em" &&
              "h-[26px] min-w-[26px] rounded-sm px-1.5 text-[0.8em] leading-none font-semibold text-ink",
            !chip &&
              size === "lg" &&
              cn(
                "h-13 min-w-14 rounded-lg border-[1.5px] border-b-2 px-4.5 text-lg leading-none font-semibold text-ink transition-[border-color,background-color,color,transform] duration-150",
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
