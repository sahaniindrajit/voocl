import { Events } from "@wailsio/runtime";
import { useEffect, useEffectEvent } from "react";

type GoEvent =
  | "session:state"
  | "history:changed"
  | "settings:changed"
  | "model:download"
  | "update:ready"
  | "shortcut:held";

/** Calls handler with the data of every event of this name from Go. */
export function useGoEvent(name: GoEvent, handler: (data: unknown) => void): void {
  const onEvent = useEffectEvent(handler);
  useEffect(
    () =>
      Events.On(name, (event) => {
        onEvent(event.data);
      }),
    [name],
  );
}
