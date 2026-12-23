import { ChevronRight } from "lucide-react";
import { Link } from "wouter";
import { Keys } from "@/components/keys";
import { useAccessibility } from "@/hooks/use-accessibility";
import { useDesktopAccess } from "@/hooks/use-desktop-access";
import { ModelState, useModel } from "@/hooks/use-model";
import { SessionState, useSessionState } from "@/hooks/use-session-state";
import { Mode, useSettings } from "@/hooks/use-settings";
import { useShortcuts } from "@/hooks/use-shortcuts";
import { modeNames } from "@/lib/names";

type Status = { dot: string; text: string; fix?: string };

/** Says whether Voocl is ready, what it's doing, or what it still needs. */
export function StatusHint() {
  const status = useStatus();
  const { pushToTalk } = useShortcuts();
  const body = (
    <>
      <span aria-hidden="true" className={`size-2 shrink-0 rounded-full ${status.dot}`} />
      <span className="min-w-0 flex-1 truncate">{status.text}</span>
      {status.fix === undefined && pushToTalk !== "" && status.dot === "bg-ok" && (
        <Keys shortcut={pushToTalk} />
      )}
    </>
  );
  // One surface for every state: only the dot and the words change, and amber
  // tints it while something is missing.
  const box = "flex h-11 items-center gap-2.5 rounded-lg pr-2 pl-3.5 text-sm";
  return (
    <div aria-live="polite">
      {status.fix === undefined ? (
        <p className={`${box} bg-ink/[0.045]`}>{body}</p>
      ) : (
        <Link
          href={status.fix}
          className={`${box} bg-warn/12 font-medium text-ink transition-colors hover:bg-warn/18`}
        >
          {body}
          <ChevronRight className="size-4 text-pencil" aria-hidden="true" />
        </Link>
      )}
    </div>
  );
}

function useStatus(): Status {
  const state = useSessionState();
  const { settings, hasOpenaiKey, hasAnthropicKey } = useSettings();
  const { status: model } = useModel();
  const { pushToTalk } = useShortcuts();
  const accessibility = useAccessibility();
  const desktop = useDesktopAccess();
  const warn = "bg-warn";
  const fixMode = "/settings/transcription";

  if (state === SessionState.StateRecording)
    return { dot: "animate-pulse bg-live", text: "Listening…" };
  if (state !== SessionState.StateIdle) return { dot: "bg-leaf", text: "Writing…" };
  if (settings.mode === Mode.ModeOpenAI && !hasOpenaiKey)
    return { dot: warn, text: "Add your OpenAI key", fix: fixMode };
  if (settings.mode === Mode.ModeClaude && !hasAnthropicKey)
    return { dot: warn, text: "Add your Anthropic key", fix: fixMode };
  if (settings.mode !== Mode.ModeOpenAI && model?.state === ModelState.StateMissing)
    return { dot: warn, text: "Get the speech model", fix: fixMode };
  if (settings.mode !== Mode.ModeOpenAI && model?.state === ModelState.StateDownloading)
    return { dot: "animate-pulse bg-leaf", text: "Downloading the speech model…" };
  if (accessibility.missing)
    return { dot: warn, text: "Allow Accessibility", fix: "/settings/shortcuts" };
  if (desktop.canAsk) {
    const text = desktop.missing === "pasting" ? "Allow Voocl to paste" : "Allow shortcuts";
    return { dot: warn, text, fix: "/settings/shortcuts" };
  }
  if (pushToTalk === "")
    return { dot: warn, text: "No shortcut for dictating yet", fix: "/settings/shortcuts" };
  return { dot: "bg-ok", text: `Ready · ${modeNames[settings.mode]}` };
}
