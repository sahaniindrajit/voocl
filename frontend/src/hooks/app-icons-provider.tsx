import type { ReactNode } from "react";
import { Apps } from "@bindings/services";
import { appName } from "@/lib/apps";
import { AppIconsContext } from "./use-app-icons";
import { useGoEvent } from "./use-go-event";
import { useLoaded } from "./use-loaded";

const load = async () =>
  new Map(((await Apps.Icons()) ?? []).map(({ name, picture }) => [appName(name), picture]));

const none = new Map<string, never>();

/** Loads the icons of apps and provides them to AppIcon. Without them, it shows logos and letters. */
export function AppIconsProvider({ children }: { children: ReactNode }) {
  const { data, reload } = useLoaded(load);
  useGoEvent("history:changed", () => void reload());
  useGoEvent("settings:changed", () => void reload());
  return <AppIconsContext value={data ?? none}>{children}</AppIconsContext>;
}
