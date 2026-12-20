import { useEffect, useState } from "react";
import { Settings } from "@bindings/services";
import { messageOf } from "@/lib/report-error";
import { useLoaded } from "./use-loaded";

const load = async () => (await Settings.Microphones()) ?? [];

/** The connected microphones. */
export function useMicrophones() {
  const { data, error } = useLoaded(load);
  return { microphones: data, error };
}

const interval = 60;

/**
 * Listens to a microphone while active and returns its level from 0 to 1. The
 * sound itself is dropped.
 */
export function useMicrophoneLevel(id: string, active: boolean) {
  const [state, setState] = useState<{ level: number; error?: string }>({ level: 0 });

  useEffect(() => {
    if (!active) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let stopped = false;
    const poll = async () => {
      const level = await Settings.MicrophoneLevel();
      if (stopped) return;
      setState({ level });
      timer = setTimeout(run, interval);
    };
    const fail = (e: unknown) => {
      if (!stopped) setState({ level: 0, error: messageOf(e) });
    };
    const run = () => {
      poll().catch(fail);
    };
    const started = Settings.StartMicrophoneTest(id);
    started.then(run, fail);
    return () => {
      stopped = true;
      clearTimeout(timer);
      setState({ level: 0 });
      // After starting, or it would start again afterwards.
      const stop = () => void Settings.StopMicrophoneTest();
      started.then(stop, stop);
    };
  }, [id, active]);

  return state;
}
