import { useEffect, useRef, useState } from "react";

/**
 * Whether a scrolling box has more below what shows, beyond spare pixels of
 * bottom padding, kept up to date as it scrolls and as it or its content
 * changes size, and whether it has scrolled down from its top.
 */
export function useMoreBelow(spare = 1) {
  const ref = useRef<HTMLDivElement>(null);
  const [more, setMore] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (el === null) return;
    const check = () => {
      setMore(el.scrollHeight - el.scrollTop - el.clientHeight > spare);
      setScrolled(el.scrollTop > 0);
    };
    check();
    const observer = new ResizeObserver(check);
    observer.observe(el);
    for (const child of el.children) observer.observe(child);
    // Pages change under the same box.
    const mutations = new MutationObserver(() => {
      for (const child of el.children) observer.observe(child);
      check();
    });
    mutations.observe(el, { childList: true });
    el.addEventListener("scroll", check, { passive: true });
    return () => {
      observer.disconnect();
      mutations.disconnect();
      el.removeEventListener("scroll", check);
    };
  }, [spare]);
  return [ref, more, scrolled] as const;
}
