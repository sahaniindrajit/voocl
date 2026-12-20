import { isMac } from "./platform";

const mouseButtons: Record<string, string> = {
  MouseMiddle: "middle mouse button",
  Mouse4: "mouse button 4",
  Mouse5: "mouse button 5",
};

/** What Mac keyboards call the modifiers. Settings name them as on Windows. */
const macNames: Record<string, string> = { Ctrl: "Control", Alt: "Option", Win: "Command" };

/**
 * A shortcut for reading, such as "Ctrl + Alt" for "Ctrl+Alt", or "Control + Option" on a Mac.
 * Never broken across lines.
 */
export function keys(shortcut: string, mac = isMac): string {
  return shortcut
    .split("+")
    .map((key) =>
      (mouseButtons[key] ?? (mac ? macNames[key] : undefined) ?? key).replaceAll(" ", "\u00a0"),
    )
    .join("\u00a0+\u00a0");
}

/** All shortcuts of an action for reading, such as "Ctrl + Alt or F9". */
export function anyOf(shortcuts: string[] | null, mac = isMac): string {
  return (shortcuts ?? []).map((s) => keys(s, mac)).join(" or ");
}
