import { Mark } from "@/components/mark";
import { SessionState, useSessionState } from "@/hooks/use-session-state";
import { useSettings } from "@/hooks/use-settings";
import { anyOf } from "@/lib/shortcuts";

/** Says what Voocl is doing, or how to start dictating. */
export function StatusHint() {
  const state = useSessionState();
  const { settings } = useSettings();
  const recording = state === SessionState.StateRecording;

  let text = `Hold ${anyOf(settings.shortcuts.pushToTalk)} and speak, in any app.`;
  if (recording) text = "Listening.";
  else if (state !== SessionState.StateIdle) text = "Writing.";

  return (
    <div className="pr-2 text-sm text-pencil">
      <Mark className={`mb-2 size-4 ${recording ? "text-live" : "text-leaf"}`} />
      <p aria-live="polite">{text}</p>
    </div>
  );
}
