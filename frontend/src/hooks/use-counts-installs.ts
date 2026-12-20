import { About } from "@bindings/services";
import { useLoaded } from "./use-loaded";

const load = () => About.CountsInstalls();

/** Whether this build sends the anonymous install count. */
export function useCountsInstalls(): boolean {
  return useLoaded(load).data ?? false;
}
