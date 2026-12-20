import type { ReactNode } from "react";
import { Row } from "@/components/page";

type SettingProps = { name: string; hint?: string | undefined; children: ReactNode };

/** A setting: its name in the margin, its control on the page. */
export function Setting({ name, hint, children }: SettingProps) {
  return (
    <Row className="py-2" margin={<h2 className="py-1.5 text-pencil">{name}</h2>}>
      {children}
      {hint !== undefined && <p className="text-sm text-pencil">{hint}</p>}
    </Row>
  );
}
