/** A shortcut for reading, such as "Ctrl + Alt" for "Ctrl+Alt". Never broken across lines. */
export function keys(shortcut: string): string {
  return shortcut.replaceAll("+", "\u00a0+\u00a0");
}
