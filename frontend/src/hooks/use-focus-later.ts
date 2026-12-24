import { useEffect, useRef } from "react";

/**
 * Keeps the keyboard's place where what had the focus goes away, such as a
 * form that closes or a row that's deleted: the returned function names what
 * comes next as a selector, and it's focused once it's there.
 */
export function useFocusLater(): (selector: string) => void {
  const next = useRef<string>(undefined);
  useEffect(() => {
    if (next.current === undefined) return;
    const el = document.querySelector<HTMLElement>(next.current);
    if (el === null) return;
    next.current = undefined;
    el.focus();
  });
  return (selector) => {
    next.current = selector;
  };
}
