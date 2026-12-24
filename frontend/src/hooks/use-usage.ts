import {
  type Totals,
  Usage,
  type UsageApp,
  type UsageDay,
  type UsageStreak,
  type UsageSummary,
} from "@bindings/services";
import { useGoEvent } from "./use-go-event";
import { useLoaded } from "./use-loaded";

export type { Totals, UsageApp, UsageDay, UsageStreak, UsageSummary };

const load = () => Usage.Summary();

/** How much was dictated and what it cost. */
export function useUsage() {
  const { data, error, reload } = useLoaded(load);
  useGoEvent("history:changed", () => void reload());
  return { summary: data, error, retry: () => void reload() };
}
