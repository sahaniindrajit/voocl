import { About } from "@bindings/services";
import { useGoEvent } from "./use-go-event";
import { useLoaded } from "./use-loaded";

const load = () => About.UpdateReady();

/** The new version that's ready to install, or "". */
export function useUpdate(): { version: string; restart: () => Promise<void> } {
  const { data, reload } = useLoaded(load);
  useGoEvent("update:ready", () => void reload());
  return { version: data ?? "", restart: () => About.RestartToUpdate() };
}
