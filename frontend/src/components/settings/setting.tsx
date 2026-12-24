import type { Icon } from "@phosphor-icons/react";
import type { ReactNode } from "react";
import { Row } from "@/components/page";

type SettingLabelProps = {
  icon?: Icon;
  name: string;
  /** Says what the setting does, under its name. */
  hint?: ReactNode;
  /** The setting's name is a heading, unless it's inside a label already. */
  as?: "h3" | "span";
};

/** The left of a setting: its icon, name and what it does. */
export function SettingLabel({ icon: Icon, name, hint, as: Name = "h3" }: SettingLabelProps) {
  return (
    <span className="flex min-w-0 items-center gap-3.5">
      {Icon !== undefined && (
        <Icon className="size-5.5 shrink-0 text-leaf" weight="duotone" aria-hidden="true" />
      )}
      <span className="min-w-0">
        <Name className="block leading-5 font-medium">{name}</Name>
        {hint !== undefined && (
          <span className="mt-0.5 block max-w-[60ch] text-md text-pencil">{hint}</span>
        )}
      </span>
    </span>
  );
}

type SettingProps = Omit<SettingLabelProps, "as"> & { children: ReactNode };

/** A setting: its icon, name and hint on the left, its control on the right. */
export function Setting({ icon, name, hint, children }: SettingProps) {
  return (
    <Row className="group/row">
      <div className="flex min-h-9 items-center justify-between gap-6">
        <SettingLabel icon={icon} name={name} hint={hint} />
        <div className="flex shrink-0 items-center gap-1">{children}</div>
      </div>
    </Row>
  );
}
