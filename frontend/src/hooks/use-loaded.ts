import { useCallback, useEffect, useState } from "react";
import { messageOf } from "@/lib/report-error";

type Loaded<T> = {
  /** Undefined until it's loaded. Kept while loading again. */
  data: T | undefined;
  error: string | undefined;
  reload: () => Promise<void>;
};

/**
 * Loads data from Go, and again when load changes. Memoize load. If it's
 * called again before it's done, only the newest result counts.
 */
export function useLoaded<T>(load: () => Promise<T>): Loaded<T> {
  const [state, setState] = useState<{ data?: T; error?: string }>({});
  const [latest] = useState({ id: 0 }); // of the newest call

  const reload = useCallback(async () => {
    const id = ++latest.id;
    try {
      const data = await load();
      if (id === latest.id) setState({ data });
    } catch (error) {
      if (id === latest.id) setState((old) => ({ ...old, error: messageOf(error) }));
    }
  }, [load, latest]);

  useEffect(() => {
    void reload(); // never rejects
    return () => {
      latest.id++; // ignore what's still loading
    };
  }, [reload, latest]);

  return { data: state.data, error: state.error, reload };
}
