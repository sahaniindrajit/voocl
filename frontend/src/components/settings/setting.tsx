import type { ReactNode } from "react";
import { Row } from "@/components/page";

type SettingLabelProps = {
  name: string;
  /** Says what the setting does, under its name. */
  hint?: ReactNode;
  /** On the hint, so the control can say it too with aria-describedby. */
  hintId?: string;
  /** The setting's name is a heading, unless it's inside a label already. */
  as?: "h3" | "span";
};

/** The left of a setting: its name and what it does. */
export function SettingLabel({ name, hint, hintId, as: Name = "h3" }: SettingLabelProps) {
  return (
    <span className={`min-w-0 ${hint === undefined ? "flex-[1_1_8rem]" : "flex-[1_1_14rem]"}`}>
      <Name className="block text-md font-medium">{name}</Name>
      {hint !== undefined && (
        <span id={hintId} className="mt-0.5 block max-w-[64ch] text-sm text-pencil">
          {hint}
        </span>
      )}
    </span>
  );
}

/** A setting's line: where the control leaves too little for the name, it goes under it. */
export const settingLine = "flex min-h-8 flex-wrap items-center justify-between gap-x-6 gap-y-3";

type SettingProps = Omit<SettingLabelProps, "as"> & { children: ReactNode };

/** A setting: its name and hint on the left, its control on the right. */
export function Setting({ name, hint, hintId, children }: SettingProps) {
  return (
    <Row className="group/row">
      <div className={settingLine}>
        <SettingLabel name={name} hint={hint} hintId={hintId} />
        <div className="ml-auto flex max-w-full items-center gap-1 @lg:shrink-0">{children}</div>
      </div>
    </Row>
  );
}
