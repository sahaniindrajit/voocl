import { About } from "@bindings/services";
import { reportError } from "./report-error";

/** Opens a web page in the user's browser. */
export function openLink(url: string): void {
  About.OpenLink(url).catch(reportError);
}
