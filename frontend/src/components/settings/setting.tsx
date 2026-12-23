import type { ReactNode } from "react";
import { Row } from "@/components/page";

type SettingProps = {
  name: string;
  /** Says what the setting does, under its name. */
  hint?: ReactNode;
  children: ReactNode;
  /** Puts the control under the name, for wide ones. */
  stacked?: boolean;
};

/** A setting: its name and hint on the left, its control on the right. */
export function Setting({ name, hint, children, stacked = false }: SettingProps) {
  const label = (
    <div className="min-w-0">
      <h3 className="font-medium">{name}</h3>
      {hint !== undefined && <p className="max-w-[60ch] text-sm text-pencil">{hint}</p>}
    </div>
  );
  if (stacked) {
    return (
      <Row>
        {label}
        <div className="mt-3">{children}</div>
      </Row>
    );
  }
  return (
    <Row>
      <div className="flex min-h-9 items-center justify-between gap-6">
        {label}
        <div className="flex shrink-0 items-center gap-1">{children}</div>
      </div>
    </Row>
  );
}
