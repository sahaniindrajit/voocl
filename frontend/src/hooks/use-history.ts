import { useCallback, useState } from "react";
import { type Dictation, History } from "@bindings/services";
import { useGoEvent } from "./use-go-event";
import { useLoaded } from "./use-loaded";

export type { Dictation };

const pageSize = 50;

type HistoryPage = { search: string; limit: number };

/** Past dictations that contain search, newest first. */
export function useHistory(search: string) {
  const [page, setPage] = useState<HistoryPage>({ search, limit: pageSize });
  const limit = page.search === search ? page.limit : pageSize;
  // One more than shown, to know whether there are older ones.
  const { data, error, reload } = useLoaded(
    useCallback(async () => (await History.List(search, 0, limit + 1)) ?? [], [search, limit]),
  );
  useGoEvent("history:changed", () => void reload());

  return {
    entries: data?.slice(0, limit),
    hasOlder: data !== undefined && data.length > limit,
    error,
    showOlder: () => {
      setPage({ search, limit: limit + pageSize });
    },
  };
}

/** What can be done with a dictation, and with all of them. */
export const historyActions = {
  copy: (id: number): Promise<void> => History.Copy(id),
  paste: (id: number): Promise<void> => History.Paste(id),
  remove: (id: number): Promise<void> => History.Delete(id),
  clear: (): Promise<void> => History.Clear(),
  count: (): Promise<number> => History.Count(),
};
