import { type ReactNode, useId } from "react";
import { RadioGroupItem } from "@/components/ui/radio-group";

type ChoiceRowProps = {
  value: string;
  chosen: boolean;
  /** How the row is divided, the same in all of a group: the radio's column comes first. */
  columns: string;
  title: ReactNode;
  /** What the choice does, in a few words. */
  does: ReactNode;
  /** Can't be chosen now; does says why, in the element with the id reasonId. */
  disabled?: boolean;
  reasonId?: string;
  /** The cells right of the title, such as an example or what it costs. */
  children: ReactNode;
};

/**
 * A choice in a RadioGroup as a line of a table, so a few of them can be
 * compared: the radio, its name and what it does, then its cells. The whole
 * line chooses it, and the chosen one is on paper. Used for the mode
 * and the style.
 */
export function ChoiceRow({
  value,
  chosen,
  columns,
  title,
  does,
  disabled = false,
  reasonId,
  children,
}: ChoiceRowProps) {
  const titleId = useId();
  const doesId = useId();
  const factsId = useId();
  return (
    <label
      className={`${columns} rounded-md px-3 py-3 transition-[background-color,box-shadow] has-focus-visible:outline-2 has-focus-visible:outline-accent ${
        chosen
          ? "bg-paper shadow-[0_1px_2px_rgb(0_0_0/0.08),0_0_0_1px_rgb(0_0_0/0.04)] dark:bg-white/[0.1] dark:shadow-none"
          : disabled
            ? "text-pencil"
            : "hover:bg-fill-soft"
      }`}
    >
      <RadioGroupItem
        value={value}
        disabled={disabled}
        aria-labelledby={titleId}
        aria-disabled={disabled || undefined}
        aria-describedby={reasonId ?? `${doesId} ${factsId}`}
        className={`mt-0.5 focus-visible:outline-none ${disabled ? "bg-transparent hover:border-control" : ""}`}
      />
      <span className="min-w-0">
        <span id={titleId} className="flex flex-wrap items-center gap-x-2 text-md font-medium">
          {title}
        </span>
        <span id={doesId} className="mt-0.5 block text-sm text-pencil">
          {does}
        </span>
      </span>
      <span id={factsId} className="contents">
        {children}
      </span>
    </label>
  );
}
