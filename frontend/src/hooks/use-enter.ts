import { useEffect, useRef } from "react";

/**
 * While on, Enter anywhere but in a control calls go: how a setup step goes
 * on once its main button is on. Controls keep Enter for themselves.
 */
export function useEnter(on: boolean, go: () => void) {
  // The latest go, so a new one on every render doesn't add and remove the listener.
  const latest = useRef(go);
  useEffect(() => {
    latest.current = go;
  });
  useEffect(() => {
    if (!on) return;
    const onKey = (e: KeyboardEvent) => {
      const target = e.target;
      const inControl =
        target instanceof HTMLElement &&
        target.closest("button, input, textarea, select, a, [role]") !== null;
      if (e.key === "Enter" && !e.isComposing && !inControl) latest.current();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
    };
  }, [on]);
}
