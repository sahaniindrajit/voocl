/** Whether Voocl runs on a Mac, where keys have other names. */
export const isMac = typeof navigator !== "undefined" && navigator.userAgent.includes("Mac OS X");

/** Whether Voocl runs on Windows. */
export const isWindows =
  typeof navigator !== "undefined" && navigator.userAgent.includes("Windows");
