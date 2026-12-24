import type { LucideIcon } from "lucide-react";
import { type ReactNode, useEffect, useId, useRef } from "react";
import { chosenCard } from "@/components/page";
import { RadioGroupItem } from "@/components/ui/radio-group";

type RadioCardProps = {
  value: string;
  chosen: boolean;
  title: ReactNode;
  /** Next to the title, such as "Recommended". */
  badge?: ReactNode;
  /** A monochrome icon left of the title, blue while chosen. */
  icon?: LucideIcon;
  /** One line on what the choice does. */
  does?: ReactNode;
  /** More under it, such as an example or a cost. */
  detail?: ReactNode;
  /**
   * Can't be chosen: its radio keeps its outline with no fill, its title and
   * line are in pencil at 70%, and the part of its line that says why, in
   * full pencil, stays readable.
   */
  disabled?: boolean;
  /** The id of the text that says why it can't be chosen. */
  reasonId?: string;
  /** Under a divider while chosen, such as what the choice still needs. */
  children?: ReactNode;
  /** Under another divider while chosen, such as a download. */
  footer?: ReactNode;
  /** Tighter, with each line on one line, so a list of them stays short. */
  compact?: boolean;
};

/**
 * A choice in a RadioGroup drawn as a card: the radio, a title, a line on
 * what it does and more under it. Used for the mode and the style.
 */
export function RadioCard({
  value,
  chosen,
  title,
  badge,
  icon: Icon,
  does,
  detail,
  disabled = false,
  reasonId,
  children,
  footer,
  compact = false,
}: RadioCardProps) {
  const titleId = useId();
  const sections = [children, footer].filter(
    (section) => chosen && section !== undefined && section !== false && section !== null,
  );
  const ref = useRevealWhenOpened(chosen && sections.length > 0);
  return (
    <div
      ref={ref}
      className={`scroll-my-6 rounded-lg border transition-[border-color,background-color,box-shadow] ${
        chosen
          ? chosenCard
          : disabled
            ? "border-outline bg-paper"
            : "border-outline bg-paper shadow-card hover:border-control"
      }`}
    >
      <label
        className={`grid grid-cols-[1.125rem_minmax(0,1fr)] gap-x-3.5 px-5 ${compact ? "py-3.5" : "py-4"}`}
      >
        <RadioGroupItem
          value={value}
          disabled={disabled}
          aria-labelledby={titleId}
          aria-disabled={disabled || undefined}
          aria-describedby={reasonId}
          className={`mt-[3px] ${disabled ? "bg-transparent hover:border-field" : ""}`}
        />
        <span className="min-w-0">
          <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            {Icon !== undefined && (
              <Icon
                className={`size-5 shrink-0 ${chosen ? "text-leaf" : "text-pencil"}`}
                strokeWidth={1.75}
                aria-hidden="true"
              />
            )}
            <span id={titleId} className={`font-semibold ${disabled ? "text-pencil/70" : ""}`}>
              {title}
            </span>
            {badge}
          </span>
          {/* With an icon, the lines under the title start where the title does. */}
          <span className={`block ${Icon === undefined ? "" : "pl-7.5"}`}>
            {does !== undefined && (
              <span
                className={`block text-sm ${disabled ? "text-pencil/70" : "text-pencil"} ${compact ? "truncate" : ""}`}
              >
                {does}
              </span>
            )}
            {detail !== undefined && <span className="mt-1.5 block">{detail}</span>}
          </span>
        </span>
      </label>
      {/* What it still needs starts on the title's column: after the icon, if it has one. */}
      {sections.map((section, i) => (
        <div
          key={i}
          className={`border-t border-leaf/20 pr-5 ${compact ? "py-3" : "pt-3.5 pb-4"} ${Icon === undefined ? "pl-[3.25rem]" : "pl-[5.125rem]"}`}
        >
          {section}
        </div>
      ))}
    </div>
  );
}

/**
 * Once a card opens to show more, after the first render, scrolls it fully
 * into view, with 24 px to spare, if it's cut off.
 */
function useRevealWhenOpened(open: boolean) {
  const ref = useRef<HTMLDivElement>(null);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (open) ref.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [open]);
  return ref;
}

type PillProps = {
  children: ReactNode;
  /** muted: why a choice is off, pencil on the quiet fill. */
  tone?: "plain" | "muted";
  id?: string;
};

/** A quiet label next to a title, such as "Recommended": an ink tint, the same on any card. */
export function Pill({ children, tone = "plain", id }: PillProps) {
  const look =
    tone === "muted"
      ? "h-5 bg-wash px-2 text-xs text-pencil"
      : "h-5 bg-badge px-2 text-xs text-ink/80";
  return (
    <span id={id} className={`inline-flex items-center rounded-full font-medium ${look}`}>
      {children}
    </span>
  );
}
