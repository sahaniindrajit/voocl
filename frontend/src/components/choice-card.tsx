import type { Icon } from "@phosphor-icons/react";
import { cn } from "cn";
import { type ReactNode, useId } from "react";
import { card, chosenCard } from "@/components/page";
import { RadioGroupItem } from "@/components/ui/radio-group";

type ChoiceCardProps = {
  value: string;
  chosen: boolean;
  icon: Icon;
  title: ReactNode;
  /** After the title, such as "Recommended". */
  badge?: ReactNode;
  /** What the choice does, in a few words. */
  does: ReactNode;
  /** Can't be chosen now; does says why, in the element with the id reasonId. */
  disabled?: boolean;
  reasonId?: string;
  /** At the card's bottom, such as an example or what it costs. */
  children?: ReactNode;
};

/**
 * A choice in a RadioGroup as an upright card, so a few of them stand side by
 * side to compare: its icon and the radio, a title, what it does, and more
 * under it. The whole card chooses it. Used for the mode and the style.
 */
export function ChoiceCard({
  value,
  chosen,
  icon: Icon,
  title,
  badge,
  does,
  disabled = false,
  reasonId,
  children,
}: ChoiceCardProps) {
  const titleId = useId();
  return (
    <label
      className={cn(
        card,
        "flex flex-col px-5 pt-4.5 pb-5 transition-[border-color,background-color,box-shadow] has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-leaf",
        chosen ? chosenCard : disabled ? "shadow-none" : "hover:border-control",
      )}
    >
      <span className="mb-3 flex items-start justify-between">
        <Icon
          className={`size-7 ${disabled ? "text-control" : "text-leaf"}`}
          weight={chosen ? "fill" : "duotone"}
          aria-hidden="true"
        />
        <RadioGroupItem
          value={value}
          disabled={disabled}
          aria-labelledby={titleId}
          aria-disabled={disabled || undefined}
          aria-describedby={reasonId}
          className={`focus-visible:outline-none ${disabled ? "bg-transparent hover:border-control" : ""}`}
        />
      </span>
      <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <span
          id={titleId}
          className={`text-heading font-semibold tracking-[-0.012em] ${disabled ? "text-pencil" : ""}`}
        >
          {title}
        </span>
        {badge}
      </span>
      <span className="mt-0.5 block text-md text-pencil">{does}</span>
      {children !== undefined && (
        <span
          className={`mt-4 block flex-1 border-t pt-4 ${chosen ? "border-tint-line" : "border-rule"}`}
        >
          {children}
        </span>
      )}
    </label>
  );
}

/** A quiet label next to a title, such as "Recommended". */
export function Pill({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex h-5 items-center rounded-full bg-leaf px-2 text-xs font-semibold text-on-leaf">
      {children}
    </span>
  );
}
