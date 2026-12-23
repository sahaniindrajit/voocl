import { cn } from "cn";

/**
 * How large keys look: plain, waiting to be pressed (a slow pulse on their
 * bottom edge), pressed right (a green edge and glow) or pressed, but other
 * keys than expected (the same in amber).
 */
export type KeysTone = "plain" | "waiting" | "done" | "other";

type KeysProps = {
  /** A shortcut as Voocl shows it, such as "Ctrl + Alt". */
  shortcut: string;
  /** sm (21 px) in running text, md (24 px) in headings and instructions, lg (52 px) in the setup. */
  size?: "sm" | "md" | "lg";
  tone?: KeysTone;
  /** For small keys in secondary text: their letters take its color. */
  muted?: boolean;
  className?: string;
};

const tones: Record<KeysTone, string> = {
  plain: "",
  // A slow pulse on the bottom edge, as if the keys were about to be pressed.
  waiting: "animate-press",
  done: "animate-pop border-ok shadow-[inset_0_-2px_0_var(--ok),0_0_0_3px_color-mix(in_oklab,var(--ok)_18%,transparent)]",
  other:
    "border-warn shadow-[inset_0_-2px_0_var(--warn),0_0_0_3px_color-mix(in_oklab,var(--warn)_18%,transparent)]",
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
        "inline-flex items-center align-middle",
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
                "h-[21px] min-w-[21px] rounded-[5px] px-1.5 text-xs leading-none font-medium shadow-[inset_0_-1px_0_var(--line)]",
                muted ? "text-pencil" : "text-ink",
              ),
            size === "md" &&
              "h-6 min-w-6 rounded-sm px-1.5 text-sm leading-none font-semibold text-ink shadow-[inset_0_-1.5px_0_var(--line)]",
            size === "lg" &&
              cn(
                "h-13 min-w-14 rounded-lg border-edge px-4.5 text-lg font-semibold text-ink shadow-[inset_0_-2px_0_var(--edge)] transition-[border-color,box-shadow] duration-200",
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
