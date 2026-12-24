import { ChevronRight, CircleAlert } from "lucide-react";
import { useLocation } from "wouter";
import { Keys } from "@/components/keys";
import { useAccessibility } from "@/hooks/use-accessibility";
import { useDesktopAccess } from "@/hooks/use-desktop-access";
import { useModel } from "@/hooks/use-model";
import { useModelWait } from "@/hooks/use-model-wait";
import { SessionState, useSessionState } from "@/hooks/use-session-state";
import { Mode, useSettings } from "@/hooks/use-settings";
import { useShortcuts } from "@/hooks/use-shortcuts";
import { type FixTarget, focusFix } from "@/lib/focus-fix";
import { modeNames } from "@/lib/names";

/**
 * What fixes a problem: the action's name, and the page it's on and the control
 * there, or what it does in place, such as resuming the model's download.
 */
type Fix = { label: string } & ({ href: string; target: FixTarget } | { act: () => void });

type Status = {
  dot: string;
  text: string;
  /** After the text, such as the mode, or how far the model's download got. */
  detail?: string;
  /** How far the model's download got, as a percentage, on a thin bar for line 2. */
  progress?: number;
  /** What's missing, and where to fix it. */
  fix?: Fix;
};

/**
 * Says whether Voocl is ready, what it's doing, or what it still needs: the
 * state on the first line, and on the second how to start, the model's
 * download as a thin bar or, as a link with a chevron, what fixes it. With a
 * fix, the whole card is the button: it opens the page, or on that page goes
 * to the field, or does it in place. No line ever truncates: every text fits
 * the card's 167 px.
 */
export function StatusHint() {
  const status = useStatus();
  const { pushToTalk } = useShortcuts();
  const [location, navigate] = useLocation();
  const { fix } = status;
  // The dot or the alert icon sits in a 16 px slot on the navigation's icon column, and the
  // text starts on its label column, 12 px after it; line 2 starts there too, in every state.
  const first = (
    <span className="flex h-5 items-center gap-3 text-sm font-medium">
      <span aria-hidden="true" className="grid w-4 shrink-0 place-items-center">
        {fix !== undefined ? (
          <CircleAlert className="size-3.5 text-warn" strokeWidth={2.25} />
        ) : (
          <span className={`size-2 rounded-full ${status.dot}`} />
        )}
      </span>
      <span
        className={`whitespace-nowrap tabular-nums ${fix !== undefined ? "text-warn" : "text-ink"}`}
      >
        {status.text}
        {status.detail !== undefined && ` · ${status.detail}`}
      </span>
    </span>
  );
  const second = "mt-1 flex h-5 items-center pl-7 text-sm";
  // The panel's outline, two lines tall in every state; in dark a faint fill, so it reads as a card as in light.
  const box =
    "block w-full rounded-lg border border-frame py-3 pr-2.5 pl-[9px] text-left dark:bg-white/[0.03]";
  return (
    <div aria-live="polite">
      {fix !== undefined ? (
        <button
          type="button"
          className={`${box} group/status transition-colors hover:bg-ink/[0.04] dark:hover:bg-ink/[0.07]`}
          onClick={() => {
            if ("act" in fix) fix.act();
            else if (!location.startsWith(fix.href) || !focusFix(fix.target)) navigate(fix.href);
          }}
        >
          {first}
          <span
            className={`${second} gap-0.5 font-medium text-link underline-offset-4 group-hover/status:underline`}
          >
            {fix.label}
            <ChevronRight className="size-3.5" aria-hidden="true" />
          </span>
        </button>
      ) : (
        <div className={box}>
          {first}
          <p className={`${second} gap-1.5 text-pencil`}>
            {status.progress !== undefined ? (
              <span
                role="progressbar"
                aria-label="Speech model"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={status.progress}
                className="block h-0.5 w-full overflow-hidden rounded-full bg-line"
              >
                <span
                  className="block h-full rounded-full bg-brand-solid transition-[width] duration-300"
                  style={{ width: `${String(status.progress)}%` }}
                />
              </span>
            ) : (
              pushToTalk !== "" && (
                <>
                  Hold <Keys shortcut={pushToTalk} muted />
                </>
              )
            )}
          </p>
        </div>
      )}
    </div>
  );
}

function useStatus(): Status {
  const state = useSessionState();
  const { settings, hasOpenaiKey, hasAnthropicKey } = useSettings();
  const { download } = useModel();
  const wait = useModelWait();
  const { pushToTalk } = useShortcuts();
  const accessibility = useAccessibility();
  const desktop = useDesktopAccess();
  const warn = "";
  const key: Fix = { label: "Add key", href: "/settings/transcription", target: "key" };
  const shortcuts = (target: FixTarget): Fix => ({
    label: "Fix in Settings",
    href: "/settings/shortcuts",
    target,
  });

  if (state === SessionState.StateRecording)
    return { dot: "animate-pulse bg-live", text: "Listening…" };
  if (state !== SessionState.StateIdle) return { dot: "bg-leaf", text: "Writing…" };
  if (settings.mode === Mode.ModeOpenAI && !hasOpenaiKey)
    return { dot: warn, text: "No OpenAI key", fix: key };
  if (settings.mode === Mode.ModeClaude && !hasAnthropicKey)
    return { dot: warn, text: "No Anthropic key", fix: key };
  if (wait?.state === "missing")
    return {
      dot: warn,
      text: "No speech model",
      fix: { label: "Get the speech model", href: "/settings/transcription", target: "model" },
    };
  const percent = `${String(wait?.percent)}%`;
  if (wait?.state === "paused")
    return {
      dot: warn,
      text: "Model paused",
      detail: percent,
      fix: { label: "Resume", act: download },
    };
  if (wait?.state === "downloading")
    return {
      dot: "animate-pulse bg-brand-solid",
      text: "Downloading model",
      detail: percent,
      progress: wait.percent,
    };
  if (accessibility.missing)
    return { dot: warn, text: "Allow Accessibility", fix: shortcuts("permissions") };
  if (desktop.canAsk) {
    const text = desktop.missing === "pasting" ? "Allow Voocl to paste" : "Allow shortcuts";
    return { dot: warn, text, fix: shortcuts("permissions") };
  }
  if (pushToTalk === "")
    return { dot: warn, text: "No dictation shortcut", fix: shortcuts("shortcut") };
  // The logo's lighter green: the darker ok green reads as black at 8 px.
  return { dot: "bg-brand-ink", text: "Ready", detail: modeNames[settings.mode] };
}
