import { useEffect } from "react";
import { undoLast } from "@/lib/undo-toast";

/** Ctrl+Z, or Cmd+Z on a Mac, brings back what was just removed. In a text field it undoes typing. */
export function useUndoKey() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== "z" || !(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey)
        return;
      if (e.target instanceof Element && e.target.closest("input, textarea") !== null) return;
      if (undoLast()) e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
    };
  }, []);
}
