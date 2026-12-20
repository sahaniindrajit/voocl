import { About } from "@bindings/services";
import { useLoaded } from "./use-loaded";

const load = () => About.Version();

/** The version, such as "0.1.0". Undefined until it's known. */
export function useVersion(): string | undefined {
  return useLoaded(load).data;
}
