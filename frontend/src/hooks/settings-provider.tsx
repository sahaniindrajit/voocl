import { type ReactNode, useEffect, useOptimistic, useRef, useTransition } from "react";
import { Settings as Service } from "@bindings/services";
import { SettingsContext, type SettingsState } from "./use-settings";
import { useGoEvent } from "./use-go-event";
import { useLoaded } from "./use-loaded";

const load = () => Service.Get();

type Props = {
  children: ReactNode;
  /** Shown if the settings can't be loaded. */
  failed: (message: string) => ReactNode;
};

/** Loads the settings and provides them to useSettings. */
export function SettingsProvider({ children, failed }: Props) {
  const { data, error, reload } = useLoaded(load);
  useGoEvent("settings:changed", () => void reload());

  if (data === undefined) return error === undefined ? null : failed(error);
  return (
    <Provider state={data} reload={reload}>
      {children}
    </Provider>
  );
}

type ProviderProps = { children: ReactNode; state: SettingsState; reload: () => Promise<void> };

function Provider({ children, state, reload }: ProviderProps) {
  // Controls react at once. If saving fails, they go back by themselves.
  const [shown, show] = useOptimistic(state);
  const [, startTransition] = useTransition();
  // The latest, for changes made later than they were rendered, such as an undo.
  const latest = useRef(shown);
  useEffect(() => {
    latest.current = shown;
  });

  const change = (next: SettingsState, save: () => Promise<void>) =>
    new Promise<void>((resolve, reject) => {
      startTransition(async () => {
        show(next);
        await save().then(resolve, reject);
        await reload();
      });
    });

  return (
    <SettingsContext
      value={{
        ...shown,
        update: (changes) => {
          const settings = { ...latest.current.settings, ...changes };
          return change({ ...latest.current, settings }, () => Service.Update(settings));
        },
        applyShortcutPreset: (preset) => change(shown, () => Service.UseShortcutPreset(preset)),
        saveKey: (account, key) => change(shown, () => Service.SaveKey(account, key)),
        deleteKey: (account) => change(shown, () => Service.DeleteKey(account)),
      }}
    >
      {children}
    </SettingsContext>
  );
}
