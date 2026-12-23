import type { ReactNode } from "react";
import { Row } from "@/components/page";

type SettingProps = { name: string; hint?: string | undefined; children: ReactNode };

/** A setting: its name on the left, its control next to it. */
export function Setting({ name, hint, children }: SettingProps) {
  return (
    <Row margin={<h3 className="pt-1.5 font-medium">{name}</h3>}>
      {children}
      {hint !== undefined && <p className="mt-1.5 text-sm text-pencil">{hint}</p>}
    </Row>
  );
}
