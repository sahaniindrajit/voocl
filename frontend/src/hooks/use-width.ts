import { useLayoutEffect, useRef, useState } from "react";

/** A ref for an element, and how wide it is, in pixels; undefined until it's measured. */
export function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState<number>();
  useLayoutEffect(() => {
    const el = ref.current;
    if (el === null) return;
    const measure = () => {
      // Zero where nothing is laid out, as in tests.
      setWidth(el.clientWidth === 0 ? undefined : el.clientWidth);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => {
      observer.disconnect();
    };
  }, []);
  return [ref, width] as const;
}
