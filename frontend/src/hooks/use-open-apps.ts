import { Apps, type OpenApp } from "@bindings/services";
import { useLoaded } from "./use-loaded";

const load = async (): Promise<OpenApp[]> => (await Apps.Open()) ?? [];

/** The apps that are open right now. reload looks again. */
export function useOpenApps() {
  const { data, reload } = useLoaded(load);
  return { apps: data ?? [], reload };
}
