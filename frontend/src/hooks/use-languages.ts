import { Settings } from "@bindings/services";
import { useLoaded } from "./use-loaded";

const load = async () => (await Settings.Languages()) ?? [];

/** The languages Voocl can translate into. Empty until they're loaded. */
export function useLanguages() {
  return useLoaded(load).data ?? [];
}
