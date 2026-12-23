import { cn } from "cn";

/**
 * How large keys look: plain, waiting to be pressed (a slow glow), pressed
 * right (green) or pressed, but other keys than expected (amber).
 */
export type KeysTone = "plain" | "waiting" | "done" | "other";

type KeysProps = {
  /** A shortcut as Voocl shows it, such as "Ctrl + Alt". */
  shortcut: string;
  size?: "sm" | "lg";
  tone?: KeysTone;
  className?: string;
};

const tones: Record<KeysTone, string> = {
  plain: "border-control bg-paper text-ink",
  waiting: "animate-breathe border-control bg-paper text-ink",
  done: "animate-pop border-ok bg-ok/12 text-ok shadow-none",
  other: "border-warn bg-warn/10 text-ink",
};

/** A shortcut drawn as keyboard keys. Of several, the first one. */
export function Keys({ shortcut, size = "sm", tone = "plain", className }: KeysProps) {
  const first = shortcut.split(" or ")[0] ?? "";
  const keys = first.split(/\s*\+\s*/).filter((k) => k !== "");
  return (
    <span
      className={cn(
        "inline-flex items-center align-middle",
        size === "sm" ? "gap-1" : "gap-2",
        className,
      )}
    >
      {keys.map((key, i) => (
        <kbd
          key={`${key}-${String(i)}`}
          className={cn(
            "inline-grid place-items-center border font-sans font-semibold whitespace-nowrap",
            size === "sm"
              ? "h-5.5 min-w-6 rounded-sm border-control bg-wash px-1.5 text-xs leading-none text-ink shadow-[inset_0_-1px_0_var(--control)]"
              : cn(
                  "h-14 min-w-16 rounded-lg border-[1.5px] px-5 text-lg shadow-[inset_0_-3px_0_color-mix(in_oklch,currentColor_14%,transparent)] transition-colors duration-200",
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
