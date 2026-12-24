/** Whether Voocl runs on a Mac, where keys have other names. */
export const isMac = typeof navigator !== "undefined" && navigator.userAgent.includes("Mac OS X");

/** Whether Voocl runs on Windows. */
export const isWindows =
  typeof navigator !== "undefined" && navigator.userAgent.includes("Windows");

/** Where the system keeps API keys, for "Kept in …". */
export const keyStore = isWindows
  ? "Windows Credential Manager"
  : isMac
    ? "your Mac’s Keychain"
    : "your system’s keyring";
