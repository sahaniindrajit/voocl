import { createContext, use } from "react";
import type { Entry } from "@/hooks/use-vocabulary";

/** A form that was left open with something typed in it. */
export type KeptForm = { entry: Entry; typed: Pick<Entry, "said" | "written"> };

/** By page: what was typed there when another page opened, until this window closes. */
export const KeptFormsContext = createContext<Map<string, KeptForm> | undefined>(undefined);

export function useKeptForms(): Map<string, KeptForm> {
  const kept = use(KeptFormsContext);
  if (kept === undefined) throw new Error("useKeptForms needs a KeptFormsContext around it");
  return kept;
}
