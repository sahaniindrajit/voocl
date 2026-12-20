const mouseButtons: Record<string, string> = {
  MouseMiddle: "middle mouse button",
  Mouse4: "mouse button 4",
  Mouse5: "mouse button 5",
};

/** A shortcut for reading, such as "Ctrl + Alt" for "Ctrl+Alt". Never broken across lines. */
export function keys(shortcut: string): string {
  return shortcut
    .split("+")
    .map((key) => (mouseButtons[key] ?? key).replaceAll(" ", "\u00a0"))
    .join("\u00a0+\u00a0");
}

/** All shortcuts of an action for reading, such as "Ctrl + Alt or F9". */
export function anyOf(shortcuts: string[] | null): string {
  return (shortcuts ?? []).map(keys).join(" or ");
}
