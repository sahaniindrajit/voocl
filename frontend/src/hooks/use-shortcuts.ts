import { anyOf, keys } from "@/lib/shortcuts";
import { useSettings } from "./use-settings";

/** The shortcuts the user has to press, for reading. One is empty if there's none. */
export function useShortcuts(): { pushToTalk: string; handsFree: string } {
  const { settings, desktop } = useSettings();
  if (desktop === null) {
    const { pushToTalk, handsFree } = settings.shortcuts;
    return { pushToTalk: anyOf(pushToTalk), handsFree: anyOf(handsFree) };
  }
  const { pushToTalk = "", handsFree = "" } = desktop.shortcuts ?? {};
  return { pushToTalk: keys(pushToTalk), handsFree: keys(handsFree) };
}
