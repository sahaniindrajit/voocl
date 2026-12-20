import { useCallback, useState } from "react";

import { Model, type ModelStatus } from "@bindings/services";
import { useGoEvent } from "./use-go-event";
import { useLoaded } from "./use-loaded";

export { State as ModelState } from "@bindings/internal/localmodel";

type ModelControls = {
  /** Undefined until it's known. */
  status: ModelStatus | undefined;
  /** Why the last download failed. */
  error: string | undefined;
  download: () => void;
  pause: () => void;
  remove: () => Promise<void>;
};

function isStatus(data: unknown): data is ModelStatus {
  return typeof data === "object" && data !== null && "state" in data && "done" in data;
}

/** The local speech model and its download, which goes on without the window. */
export function useModel(): ModelControls {
  const loaded = useLoaded(useCallback(() => Model.Status(), []));
  const [live, setLive] = useState<ModelStatus>();
  const [error, setError] = useState<string>();
  useGoEvent("model:download", (data) => {
    if (isStatus(data)) setLive(data);
  });

  return {
    status: live ?? loaded.data,
    error: error ?? loaded.error,
    download: () => {
      setError(undefined);
      Model.Download().catch((e: unknown) => {
        setError(e instanceof Error ? e.message : String(e));
      });
    },
    pause: () => void Model.Pause(),
    remove: () => Model.Remove(),
  };
}
