import { cn } from "cn";

type KeysProps = {
  /** A shortcut as Voocl shows it, such as "Ctrl + Alt". */
  shortcut: string;
  /** Lights the keys up, while they're held. */
  pressed?: boolean;
  size?: "sm" | "lg";
  className?: string;
};

/** A shortcut drawn as keyboard keys. Of several, the first one. */
export function Keys({ shortcut, pressed = false, size = "sm", className }: KeysProps) {
  const first = shortcut.split(" or ")[0] ?? "";
  const keys = first.split(/\s*\+\s*/).filter((k) => k !== "");
  return (
    <span className={cn("inline-flex items-center gap-1 align-middle", className)}>
      {keys.map((key, i) => (
        <kbd
          key={`${key}-${String(i)}`}
          className={cn(
            "inline-grid place-items-center rounded-md border font-sans font-semibold whitespace-nowrap transition-all duration-150",
            size === "sm"
              ? "h-5.5 min-w-5.5 border-b-2 px-1.5 text-xs"
              : "h-12 min-w-14 rounded-xl border-b-4 px-4 text-lg",
            pressed
              ? "translate-y-px border-leaf bg-leaf text-on-leaf"
              : "border-line bg-paper text-ink",
          )}
        >
          {key}
        </kbd>
      ))}
    </span>
  );
}
