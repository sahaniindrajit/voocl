import type { Icon } from "@phosphor-icons/react";
import type { ReactNode } from "react";
import { Row } from "@/components/page";

type SettingLabelProps = {
  icon?: Icon;
  name: string;
  /** Says what the setting does, under its name. */
  hint?: ReactNode;
  /** On the hint, so the control can say it too with aria-describedby. */
  hintId?: string;
  /** The setting's name is a heading, unless it's inside a label already. */
  as?: "h3" | "span";
};

/** The left of a setting: its icon, name and what it does. */
export function SettingLabel({
  icon: Icon,
  name,
  hint,
  hintId,
  as: Name = "h3",
}: SettingLabelProps) {
  return (
    <span className="flex min-w-0 flex-[1_1_14rem] items-center gap-3">
      {Icon !== undefined && (
        // As wide as an app's tile, so names line up in both kinds of rows.
        <span className="grid w-7 shrink-0 place-items-center">
          <Icon className="size-5.5 text-leaf" weight="duotone" aria-hidden="true" />
        </span>
      )}
      <span className="min-w-0">
        <Name className="block leading-5 font-medium">{name}</Name>
        {hint !== undefined && (
          <span id={hintId} className="mt-0.5 block max-w-[60ch] text-md text-pencil">
            {hint}
          </span>
        )}
      </span>
    </span>
  );
}

/** A setting's line: where the control leaves too little for the name, it goes under it. */
export const settingLine = "flex min-h-9 flex-wrap items-center justify-between gap-x-6 gap-y-3";

type SettingProps = Omit<SettingLabelProps, "as"> & { children: ReactNode };

/** A setting: its icon, name and hint on the left, its control on the right. */
export function Setting({ icon, name, hint, hintId, children }: SettingProps) {
  return (
    <Row className="group/row">
      <div className={settingLine}>
        <SettingLabel icon={icon} name={name} hint={hint} hintId={hintId} />
        <div className="ml-auto flex max-w-full items-center gap-1 @lg:shrink-0">{children}</div>
      </div>
    </Row>
  );
}
