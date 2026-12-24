import { createContext, use } from "react";
import type { Picture } from "@bindings/services";
import { appName } from "@/lib/apps";

export { Tone } from "@bindings/internal/appicon";
export type { Picture };

/** The icons of apps on this computer, by the name people say. */
export const AppIconsContext = createContext<ReadonlyMap<string, Picture>>(new Map());

/** An app's own icon, if it's in the history or has a style of its own. */
export function useAppPicture(name: string): Picture | undefined {
  return use(AppIconsContext).get(appName(name));
}
