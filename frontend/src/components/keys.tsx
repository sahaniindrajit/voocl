import { cn } from "cn";

/**
 * How large keys look: plain, waiting to be pressed (the outline pulses
 * slowly), pressed right (a green outline and tint) or pressed, but other
 * keys than expected (a darker neutral outline).
 */
export type KeysTone = "plain" | "waiting" | "done" | "other";

type KeysProps = {
  /** A shortcut as Voocl shows it, such as "Ctrl + Alt". */
  shortcut: string;
  /**
   * xs (20 px, 12 px semibold) in the sidebar, sm (21 px) in running text, md (24 px) in instructions, em (1.25 of their
   * own 0.8 em, on the text's baseline) in headings, lg (52 px) in the setup.
   */
  size?: "xs" | "sm" | "md" | "em" | "lg";
  tone?: KeysTone;
  /** For small keys in secondary text: their letters take its color. */
  muted?: boolean;
  className?: string;
};

// Large keys are flat: a 1.5 px outline and a 2 px bottom edge, nothing else.
const tones: Record<KeysTone, string> = {
  plain: "",
  waiting: "animate-[key-wait_1.2s_ease-in-out_infinite_alternate]",
  done: "animate-[key-press_220ms_ease-out] border-ok bg-[color-mix(in_oklab,var(--ok)_10%,var(--paper))]",
  other: "border-control",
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
        size === "em" ? "align-[-0.05em]" : "align-middle",
        size === "lg" ? "gap-2.5" : "gap-1",
        className,
      )}
    >
      {keys.map((key, i) => (
        <kbd
          key={`${key}-${String(i)}`}
          className={cn(
            "inline-grid place-items-center border border-line bg-paper font-sans whitespace-nowrap",
            size === "xs" &&
              cn(
                "h-5 min-w-5 rounded-[5px] border-b-2 px-1.5 text-xs leading-none font-semibold",
                muted ? "text-pencil" : "text-ink",
              ),
            size === "sm" &&
              cn(
                "h-[21px] min-w-[21px] rounded-[5px] border-b-2 px-1.5 text-xs leading-none font-medium",
                muted ? "text-pencil" : "text-ink",
              ),
            size === "md" &&
              "h-6 min-w-6 rounded-sm border-b-2 px-1.5 text-sm leading-none font-semibold text-ink",
            size === "em" &&
              "h-[1.25em] min-w-[1.25em] rounded-sm border-b-2 px-[0.35em] text-[0.8em] leading-none font-semibold text-ink",
            size === "lg" &&
              cn(
                "h-13 min-w-14 rounded-lg border-[1.5px] border-b-2 border-edge px-4.5 text-lg font-semibold text-ink transition-[border-color,background-color] duration-200",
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
