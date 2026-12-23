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

/** How loud counts as hearing someone, and for how many levels in a row (about half a second). */
const speaking = 0.12;
const speakingFor = 8;

/** The newest levels kept, for drawing them over time: one per bar of the wave, 3 px and 3 px apart across 472 px. */
export const kept = 78;

type Level = {
  level: number;
  /** The last levels, oldest first. */
  recent: number[];
  /** Whether someone spoke for a moment since the test started. */
  heard: boolean;
  error?: string;
};

const quiet: Level = { level: 0, recent: [], heard: false };

/**
 * Listens to a microphone while active and returns its level from 0 to 1. The
 * sound itself is dropped.
 */
export function useMicrophoneLevel(id: string, active: boolean) {
  const [state, setState] = useState<Level>(quiet);

  useEffect(() => {
    if (!active) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let stopped = false;
    const poll = async () => {
      const level = await Settings.MicrophoneLevel();
      if (stopped) return;
      setState((old) => {
        const recent = [...old.recent.slice(1 - kept), level];
        const loud = recent.slice(-speakingFor);
        const heard =
          old.heard || (loud.length === speakingFor && loud.every((l) => l >= speaking));
        return { level, recent, heard };
      });
      timer = setTimeout(run, interval);
    };
    const fail = (e: unknown) => {
      if (!stopped) setState({ ...quiet, error: messageOf(e) });
    };
    const run = () => {
      poll().catch(fail);
    };
    const started = Settings.StartMicrophoneTest(id);
    started.then(run, fail);
    return () => {
      stopped = true;
      clearTimeout(timer);
      setState(quiet);
      // After starting, or it would start again afterwards.
      const stop = () => void Settings.StopMicrophoneTest();
      started.then(stop, stop);
    };
  }, [id, active]);

  return state;
}
