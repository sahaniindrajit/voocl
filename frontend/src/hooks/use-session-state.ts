import { useState } from "react";
import { State } from "@bindings/internal/session";
import { useGoEvent } from "./use-go-event";

export { State as SessionState } from "@bindings/internal/session";

const states: unknown[] = Object.values(State);

function isState(data: unknown): data is State {
  return states.includes(data);
}

/** What Voocl is doing right now. */
export function useSessionState(): State {
  const [state, setState] = useState<State>(State.StateIdle);
  useGoEvent("session:state", (data) => {
    if (isState(data)) setState(data);
  });
  return state;
}
