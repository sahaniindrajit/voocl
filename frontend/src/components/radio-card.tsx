import type { LucideIcon } from "lucide-react";
import { type ReactNode, useId } from "react";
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
  /** Can't be chosen: its title, line and detail fade alike; the badge says why. */
  disabled?: boolean;
  /** The id of the text that says why it can't be chosen. */
  reasonId?: string;
  /** Under a divider while chosen, such as what the choice still needs. */
  children?: ReactNode;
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
}: RadioCardProps) {
  const titleId = useId();
  const fade = disabled ? "opacity-55" : "";
  return (
    <div
      className={`rounded-lg border transition-[border-color,background-color,box-shadow] ${
        chosen
          ? chosenCard
          : disabled
            ? "border-rule bg-paper"
            : "border-rule bg-paper hover:border-control"
      }`}
    >
      <label className="grid grid-cols-[1.125rem_minmax(0,1fr)] gap-x-3.5 p-5">
        <RadioGroupItem
          value={value}
          disabled={disabled}
          aria-labelledby={titleId}
          aria-disabled={disabled || undefined}
          aria-describedby={reasonId}
          className={`mt-[3px] ${disabled ? "border-line hover:border-line" : ""}`}
        />
        <span className="min-w-0">
          <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            {Icon !== undefined && (
              <Icon
                className={`size-5 shrink-0 ${chosen ? "text-leaf" : "text-pencil"} ${fade}`}
                strokeWidth={1.75}
                aria-hidden="true"
              />
            )}
            <span id={titleId} className={`font-semibold ${fade}`}>
              {title}
            </span>
            {badge}
          </span>
          {/* With an icon, the lines under the title start where the title does. */}
          <span className={`block ${Icon === undefined ? "" : "pl-7.5"} ${fade}`}>
            {does !== undefined && <span className="mt-0.5 block text-md text-pencil">{does}</span>}
            {detail !== undefined && <span className="mt-2 block">{detail}</span>}
          </span>
        </span>
      </label>
      {chosen && children !== undefined && (
        <div className="border-t border-leaf/20 px-5 pt-4 pb-4 pl-[3.25rem]">{children}</div>
      )}
    </div>
  );
}

type PillProps = {
  children: ReactNode;
  /** warn: why a choice is off, 13 px on an amber tint, never faded with its card. */
  tone?: "plain" | "warn";
  id?: string;
};

/** A quiet label next to a title, such as "Recommended": an ink tint, the same on any card. */
export function Pill({ children, tone = "plain", id }: PillProps) {
  const look =
    tone === "warn"
      ? "h-6 bg-[color-mix(in_oklab,var(--warn)_12%,transparent)] px-2.5 text-sm text-warn"
      : "h-5 bg-badge px-2 text-xs text-ink/80";
  return (
    <span id={id} className={`inline-flex items-center rounded-full font-medium ${look}`}>
      {children}
    </span>
  );
}
