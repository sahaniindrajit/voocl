import { useEffect, useState } from "react";

/** Whether on has stayed on for ms since it, or key, last changed. */
export function useAfter(on: boolean, ms: number, key = ""): boolean {
  const [passed, setPassed] = useState(false);
  useEffect(() => {
    if (!on) return;
    const timer = setTimeout(() => {
      setPassed(true);
    }, ms);
    return () => {
      clearTimeout(timer);
      setPassed(false);
    };
  }, [on, ms, key]);
  return on && passed;
}
