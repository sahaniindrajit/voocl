import { ModelState, useModel } from "./use-model";
import { Mode, useSettings } from "./use-settings";

/**
 * Why a dictation can't start yet in a mode that transcribes on this computer:
 * the speech model is still downloading, its download is paused, or it was
 * never downloaded. Dictating then fails at once, so the boxes to try it in
 * wait instead. Undefined once it's ready, in OpenAI mode, and until the
 * model's status is known.
 */
export type ModelWait = {
  state: "downloading" | "paused" | "missing";
  percent: number;
  /** The model's size, in bytes. */
  total: number;
};

export function useModelWait(): ModelWait | undefined {
  const { settings } = useSettings();
  const { status } = useModel();
  if (settings.mode === Mode.ModeOpenAI || status === undefined) return undefined;
  if (status.state === ModelState.StateReady) return undefined;
  const percent = Math.floor((status.done / Math.max(status.total, 1)) * 100);
  const { total } = status;
  if (status.state === ModelState.StateDownloading) return { state: "downloading", percent, total };
  return { state: status.done > 0 ? "paused" : "missing", percent, total };
}
