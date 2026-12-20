import { Window } from "@wailsio/runtime";

/** Closes the window. Voocl keeps running in the tray. */
export function closeWindow(): Promise<void> {
  return Window.Close();
}
