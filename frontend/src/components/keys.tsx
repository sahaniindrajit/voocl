import { cn } from "cn";

/**
 * How large keys look: plain, waiting to be pressed (a slow glow), pressed
 * right (a green ring) or pressed, but other keys than expected (an amber ring).
 */
export type KeysTone = "plain" | "waiting" | "done" | "other";

type KeysProps = {
  /** A shortcut as Voocl shows it, such as "Ctrl + Alt". */
  shortcut: string;
  /** sm in running text, md in a heading, lg as the thing to press. */
  size?: "sm" | "md" | "lg";
  tone?: KeysTone;
  /** For small keys in secondary text: their letters take its color. */
  muted?: boolean;
  className?: string;
};

const tones: Record<KeysTone, string> = {
  plain: "",
  waiting: "animate-breathe",
  done: "animate-pop outline-2 outline-offset-2 outline-ok",
  other: "outline-2 outline-offset-2 outline-warn",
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
                "h-5 min-w-5 rounded-[5px] px-1.5 text-[11.5px] leading-none font-medium shadow-[inset_0_-1px_0_var(--line)]",
                muted ? "text-pencil" : "text-ink",
              ),
            size === "md" &&
              "h-7 min-w-7 rounded-sm px-2 text-sm leading-none font-semibold text-ink shadow-[inset_0_-1.5px_0_var(--line)]",
            size === "lg" &&
              cn(
                "h-14 min-w-16 rounded-lg border-b-[3px] border-b-control px-5 text-lg font-semibold text-ink shadow-[inset_0_1px_0_var(--key-light)] transition-[outline-color] duration-200",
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
