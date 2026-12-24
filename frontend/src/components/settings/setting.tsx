import type { ReactNode } from "react";
import { Row } from "@/components/page";

type SettingProps = {
  name: string;
  /** Says what the setting does, under its name. */
  hint?: ReactNode;
  children: ReactNode;
};

/**
 * A setting: its name (15 px, regular) and hint on the left, its control on
 * the right. Controls that only matter on a closer look can show on hover
 * with group-hover/row.
 */
export function Setting({ name, hint, children }: SettingProps) {
  const label = (
    <div className="min-w-0">
      <h3 className="leading-5">{name}</h3>
      {hint !== undefined && <p className="max-w-[60ch] text-md text-pencil">{hint}</p>}
    </div>
  );
  return (
    <Row className="group/row">
      <div className="flex min-h-9 items-center justify-between gap-6">
        {label}
        <div className="flex shrink-0 items-center gap-1">{children}</div>
      </div>
    </Row>
  );
}
