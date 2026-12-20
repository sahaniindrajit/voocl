import { useEffect, useRef, useState } from "react";
import { type CapturedShortcut, Settings } from "@bindings/services";

type Capture = ReturnType<typeof Settings.CaptureShortcut>;

/** Waits for the user to press a shortcut. */
export function useShortcutCapture() {
  const [capturing, setCapturing] = useState(false);
  const running = useRef<Capture>(undefined);

  const cancel = () => {
    void running.current?.cancel();
    running.current = undefined;
    setCapturing(false);
  };
  useEffect(
    () => () => {
      void running.current?.cancel();
    },
    [],
  );

  /** Resolves with the shortcut, or null if the user canceled. */
  const capture = async (): Promise<CapturedShortcut | null> => {
    cancel();
    const call = Settings.CaptureShortcut();
    running.current = call;
    setCapturing(true);
    try {
      const captured = await call;
      return captured.shortcut === "" ? null : captured;
    } catch (error) {
      if (running.current !== call) return null; // canceled
      throw error;
    } finally {
      if (running.current === call) {
        running.current = undefined;
        setCapturing(false);
      }
    }
  };

  return { capturing, capture, cancel };
}
