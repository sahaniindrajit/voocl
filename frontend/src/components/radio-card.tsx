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
  /** Can't be chosen: only the detail fades, and reason says why. */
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
                className={`size-5 shrink-0 ${chosen ? "text-leaf" : "text-pencil"}`}
                strokeWidth={1.75}
                aria-hidden="true"
              />
            )}
            <span id={titleId} className={`font-semibold ${disabled ? "text-pencil" : ""}`}>
              {title}
            </span>
            {badge}
          </span>
          {/* With an icon, the lines under the title start where the title does. */}
          <span className={`block ${Icon === undefined ? "" : "pl-7.5"}`}>
            {does !== undefined && <span className="mt-0.5 block text-sm text-pencil">{does}</span>}
            {detail !== undefined && (
              <span className={`mt-2 block ${disabled ? "opacity-50" : ""}`}>{detail}</span>
            )}
          </span>
        </span>
      </label>
      {chosen && children !== undefined && (
        <div className="border-t border-leaf/20 px-5 pt-4 pb-4 pl-[3.25rem]">{children}</div>
      )}
    </div>
  );
}

/** A quiet label next to a title, such as "Recommended". */
export function Pill({ children }: { children: ReactNode }) {
  return (
    <span className="rounded-full bg-wash px-2 py-px text-xs font-medium text-pencil">
      {children}
    </span>
  );
}
