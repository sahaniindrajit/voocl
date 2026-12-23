import { Keys } from "@/components/keys";
import { SessionState, useSessionState } from "@/hooks/use-session-state";
import { useShortcuts } from "@/hooks/use-shortcuts";

/** Says what Voocl is doing, or how to start dictating. */
export function StatusHint() {
  const state = useSessionState();
  const { pushToTalk } = useShortcuts();
  const recording = state === SessionState.StateRecording;
  const busy = !recording && state !== SessionState.StateIdle;

  let text = <>Hold to dictate in any app</>;
  if (pushToTalk === "") text = <>No shortcut for dictating yet. Add one in Settings.</>;
  if (recording) text = <>Listening…</>;
  else if (busy) text = <>Writing…</>;

  return (
    <div className="rounded-xl border border-rule bg-paper/60 px-3 py-2.5 text-sm">
      <p aria-live="polite" className="flex items-center gap-2 text-pencil">
        <span
          className={`size-2 shrink-0 rounded-full ${recording ? "animate-pulse bg-live" : busy ? "bg-leaf" : "bg-pencil/40"}`}
        />
        {text}
      </p>
      {pushToTalk !== "" && !recording && !busy && (
        <Keys shortcut={pushToTalk} pressed={false} className="mt-2" />
      )}
    </div>
  );
}
