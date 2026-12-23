import { ChevronRight, CircleAlert } from "lucide-react";
import { Link, useLocation } from "wouter";
import { Keys } from "@/components/keys";
import { useAccessibility } from "@/hooks/use-accessibility";
import { useDesktopAccess } from "@/hooks/use-desktop-access";
import { useMissingKey } from "@/hooks/use-missing-key";
import { ModelState, useModel } from "@/hooks/use-model";
import { SessionState, useSessionState } from "@/hooks/use-session-state";
import { Mode, useSettings } from "@/hooks/use-settings";
import { useShortcuts } from "@/hooks/use-shortcuts";
import { modeNames } from "@/lib/names";

type Status = {
  dot: string;
  text: string;
  /** After the text, in pencil, such as the mode. */
  detail?: string;
  /** Where to fix what's missing. */
  fix?: string;
};

/**
 * Says whether Voocl is ready, what it's doing, or what it still needs: the
 * state on the first line, how to start or where to fix it on the second.
 */
export function StatusHint() {
  const status = useStatus();
  const { pushToTalk } = useShortcuts();
  const [location] = useLocation();
  const missingKey = useMissingKey() !== undefined;
  const warning = status.fix !== undefined;
  // The page already offers the fix: Home's banner, or the page it leads to.
  const fixShown =
    warning &&
    ((missingKey && location === "/") ||
      (status.fix !== undefined && location.startsWith(status.fix)));
  // The dot or the alert icon sits in a 14 px slot, so line 2 starts at the same inset in every state.
  const first = (
    <span className="flex items-center gap-2 text-sm font-medium">
      <span aria-hidden="true" className="grid w-3.5 shrink-0 place-items-center">
        {warning ? (
          <CircleAlert className="size-3.5 text-warn" strokeWidth={2.25} />
        ) : (
          <span className={`size-2 rounded-full ${status.dot}`} />
        )}
      </span>
      <span className={`truncate ${warning ? "text-warn" : "text-ink"}`}>
        {status.text}
        {status.detail !== undefined && ` · ${status.detail}`}
      </span>
    </span>
  );
  const second = "mt-1 flex items-center pl-5.5 text-xs text-pencil";
  // No fill, only the panel's outline, in both themes.
  const box = "block rounded-lg border border-frame px-3.5 py-3";
  return (
    <div aria-live="polite">
      {fixShown ? (
        <div className={box}>{first}</div>
      ) : warning ? (
        <Link
          href={status.fix ?? "/settings"}
          className={`${box} transition-colors hover:bg-ink/[0.04] dark:hover:bg-ink/[0.07]`}
        >
          {first}
          <span className={`${second} gap-0.5`}>
            Fix in Settings
            <ChevronRight className="size-3.5" aria-hidden="true" />
          </span>
        </Link>
      ) : (
        <div className={box}>
          {first}
          {pushToTalk !== "" && (
            <p className={`${second} gap-1.5`}>
              Hold <Keys shortcut={pushToTalk} muted />
            </p>
          )}
        </div>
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
  const warn = "";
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
  // The logo's lighter green: the darker ok green reads as black at 8 px.
  return { dot: "bg-brand-ink", text: "Ready", detail: modeNames[settings.mode] };
}
