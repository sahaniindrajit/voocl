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
  const first = (
    <span className="flex items-center gap-2 text-sm font-medium">
      {warning ? (
        <CircleAlert
          className="size-3.5 shrink-0 text-warn"
          strokeWidth={2.25}
          aria-hidden="true"
        />
      ) : (
        <span aria-hidden="true" className={`size-2 shrink-0 rounded-full ${status.dot}`} />
      )}
      <span className={`truncate ${warning ? "text-warn" : "text-ink"}`}>{status.text}</span>
      {status.detail !== undefined && (
        <>
          <span aria-hidden="true" className="-mx-0.5 text-pencil">
            ·
          </span>
          <span className="text-ink/70">{status.detail}</span>
        </>
      )}
    </span>
  );
  // Light: an outline on the canvas; dark: a quiet fill.
  const box =
    "block rounded-lg border border-rule px-3 py-2.5 dark:border-transparent dark:bg-ink/[0.045]";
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
          <span className="mt-1 flex items-center gap-0.5 pl-5.5 text-sm font-medium text-warn">
            Fix in Settings
            <ChevronRight className="size-3.5" aria-hidden="true" />
          </span>
        </Link>
      ) : (
        <div className={box}>
          {first}
          {pushToTalk !== "" && (
            <p className="mt-1 flex items-center gap-1.5 pl-4 text-sm text-pencil">
              Hold <Keys shortcut={pushToTalk} size="xs" muted />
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
  return { dot: "bg-ok", text: "Ready", detail: modeNames[settings.mode] };
}
