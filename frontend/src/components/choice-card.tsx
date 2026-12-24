import type { Icon } from "@phosphor-icons/react";
import { cn } from "cn";
import { type ReactNode, useId } from "react";
import { BrandLogo } from "@/components/app-icon";
import { card } from "@/components/page";
import { RadioGroupItem } from "@/components/ui/radio-group";
import type { AppLogo } from "@/lib/apps";

type ChoiceCardProps = {
  value: string;
  chosen: boolean;
  icon?: Icon;
  /** Without an icon, the logo of who does it. */
  logo?: AppLogo;
  title: ReactNode;
  /** After the title, such as "Recommended". */
  badge?: ReactNode;
  /** What the choice does, in a few words. */
  does: ReactNode;
  /** Can't be chosen now; does says why, in the element with the id reasonId. */
  disabled?: boolean;
  reasonId?: string;
  /** Instead of children where the cards are rows, so choosing one never moves the others. */
  brief?: string;
  /** At the card's bottom, such as an example or what it costs. */
  children?: ReactNode;
};

/**
 * A choice in a RadioGroup as an upright card, so a few of them stand side by
 * side to compare: its icon and the radio, a title, what it does, and more
 * under it. Where there's no room side by side, they're rows: with a brief line
 * each, all of the same height, or else only the chosen one shows more. Side by side, their lines are on the same heights: the
 * group is a grid, and each card takes four of its rows. The whole card chooses it. Used for the mode and the
 * style.
 */
export function ChoiceCard({
  value,
  chosen,
  icon: Icon,
  logo,
  title,
  badge,
  does,
  disabled = false,
  reasonId,
  brief,
  children,
}: ChoiceCardProps) {
  const titleId = useId();
  const doesId = useId();
  const moreId = useId();
  return (
    <label
      className={cn(
        card,
        "relative flex flex-col px-5 py-3.5 pl-16 transition-[border-color,background-color,box-shadow] has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ink @2xl:row-span-4 @2xl:grid @2xl:grid-rows-subgrid @2xl:gap-y-0 @2xl:pt-4.5 @2xl:pb-5 @2xl:pl-5",
        chosen ? "border-voice inset-ring inset-ring-voice" : !disabled && "hover:border-control",
      )}
    >
      <span className="flex items-start justify-between @max-2xl:absolute @max-2xl:inset-x-5 @max-2xl:top-4.5 @2xl:mb-3">
        {Icon === undefined ? (
          logo !== undefined && <BrandLogo {...logo} className="size-7" />
        ) : (
          <Icon
            className={`size-7 ${disabled ? "text-control" : "text-ink"}`}
            weight="duotone"
            aria-hidden="true"
          />
        )}
        <RadioGroupItem
          value={value}
          disabled={disabled}
          aria-labelledby={titleId}
          aria-disabled={disabled || undefined}
          aria-describedby={reasonId ?? (children === undefined ? doesId : `${doesId} ${moreId}`)}
          className={`mt-[5px] focus-visible:outline-none ${disabled ? "bg-transparent hover:border-control" : ""}`}
        />
      </span>
      <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <span
          id={titleId}
          className={`text-heading font-semibold ${disabled ? "text-pencil" : ""}`}
        >
          {title}
        </span>
        {badge}
      </span>
      <span id={doesId} className="mt-0.5 block text-md text-pencil">
        {does}
      </span>
      {brief !== undefined && (
        <span
          className={`mt-1.5 line-clamp-2 text-md @2xl:hidden ${disabled ? "text-pencil" : ""}`}
        >
          {brief}
        </span>
      )}
      {children !== undefined && (
        <span
          id={moreId}
          className={`mt-3 block flex-1 border-t border-rule pt-3 @2xl:mt-4 @2xl:pt-4 ${chosen && brief === undefined ? "" : "@max-2xl:hidden"}`}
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
    <span className="inline-flex h-5 items-center rounded-full bg-fill px-2 text-xs font-medium text-pencil">
      {children}
    </span>
  );
}
