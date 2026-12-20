import { Browser } from "@wailsio/runtime";
import { reportError } from "./report-error";

/** Opens a web page in the user's browser. */
export function openLink(url: string): void {
  Browser.OpenURL(url).catch(reportError);
}
