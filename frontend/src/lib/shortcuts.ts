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

/**
 * What to do with the keys held so far: hold them together, add the ones
 * still missing, keep holding once they're all down, and let go once they've
 * been held long enough.
 */
export function nextStep(shortcut: string, held: string[], heldLong = false): string {
  const missing = missingKeys(shortcut, held);
  if (held.length === 0) return "Hold them together, then let go.";
  if (missing.length === 0) return heldLong ? "Now let go." : "Keep holding…";
  return `Now add ${missing.join(" and ")}.`;
}

/** The keys of a shortcut not held yet. */
export function missingKeys(shortcut: string, held: string[]): string[] {
  return shortcut.split(/\s*\+\s*/).filter((k) => k !== "" && !held.includes(k));
}
