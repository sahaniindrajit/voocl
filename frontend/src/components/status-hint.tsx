import { ArrowRightIcon, WarningCircleIcon } from "@phosphor-icons/react";
import { useLocation } from "wouter";
import { Keys } from "@/components/keys";
import { VoiceBars } from "@/components/voice-bars";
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
  /** What it's doing: waiting, or listening or writing, when the voice's bars move. */
  sign: "ready" | "listening" | "writing" | "downloading";
  text: string;
  /** After the text, such as the mode, or how far the model's download got. */
  detail?: string;
  /** How far the model's download got, as a percentage, on a thin bar for line 2. */
  progress?: number;
  /** What's missing, and where to fix it. */
  fix?: Fix;
};

const signs: Record<Status["sign"], string> = {
  ready: "",
  listening: "text-live",
  writing: "",
  downloading: "opacity-50",
};

/**
 * Says whether Voocl is ready, what it's doing, or what it still needs: the
 * state on the first line next to the voice's bars, and on the second how to
 * start, the model's download as a thin bar or, as a link with an arrow, what
 * fixes it. With a fix, the whole card is the button: it opens the page, or
 * on that page goes to the field, or does it in place. No line ever truncates.
 */
export function StatusHint() {
  const status = useStatus();
  const { pushToTalk } = useShortcuts();
  const [location, navigate] = useLocation();
  const { fix } = status;
  const first = (
    <span className="flex h-5 items-center gap-2.5 text-sm font-semibold">
      <span aria-hidden="true" className="grid w-5 shrink-0 place-items-center">
        {fix !== undefined ? (
          <WarningCircleIcon className="size-4.5 text-warn" weight="fill" />
        ) : (
          <VoiceBars
            live={status.sign === "listening" || status.sign === "writing"}
            className={`h-3.5 ${signs[status.sign]}`}
          />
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
  const second = "mt-1.5 flex h-5 items-center pl-7.5 text-sm";
  const box = "block w-full rounded-[13px] bg-white/[0.06] py-3 pr-2.5 pl-2.5 text-left";
  return (
    <div aria-live="polite">
      {fix !== undefined ? (
        <button
          type="button"
          className={`${box} group/status transition-colors hover:bg-white/[0.1]`}
          onClick={() => {
            if ("act" in fix) fix.act();
            else if (!location.startsWith(fix.href) || !focusFix(fix.target)) navigate(fix.href);
          }}
        >
          {first}
          <span className={`${second} gap-1 font-medium text-ink`}>
            {fix.label}
            <ArrowRightIcon
              className="size-3.5 transition-transform group-hover/status:translate-x-0.5"
              weight="bold"
              aria-hidden="true"
            />
          </span>
        </button>
      ) : (
        <div className={box}>
          {first}
          <p className={`${second} gap-1.5 text-white/70`}>
            {status.progress !== undefined ? (
              <span
                role="progressbar"
                aria-label="Speech model"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={status.progress}
                className="block h-1 w-full overflow-hidden rounded-full bg-white/15"
              >
                <span
                  className="block h-full rounded-full bg-leaf transition-[width] duration-300"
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
  const key: Fix = { label: "Add key", href: "/settings/transcription", target: "key" };
  const shortcuts = (target: FixTarget): Fix => ({
    label: "Fix in Settings",
    href: "/settings/shortcuts",
    target,
  });

  if (state === SessionState.StateRecording) return { sign: "listening", text: "Listening…" };
  if (state !== SessionState.StateIdle) return { sign: "writing", text: "Writing…" };
  if (settings.mode === Mode.ModeOpenAI && !hasOpenaiKey)
    return { sign: "ready", text: "No OpenAI key", fix: key };
  if (settings.mode === Mode.ModeClaude && !hasAnthropicKey)
    return { sign: "ready", text: "No Anthropic key", fix: key };
  if (wait?.state === "missing")
    return {
      sign: "ready",
      text: "No speech model",
      fix: { label: "Get the speech model", href: "/settings/transcription", target: "model" },
    };
  const percent = `${String(wait?.percent)}%`;
  if (wait?.state === "paused")
    return {
      sign: "ready",
      text: "Model paused",
      detail: percent,
      fix: { label: "Resume", act: download },
    };
  if (wait?.state === "downloading")
    return {
      sign: "downloading",
      text: "Downloading model",
      detail: percent,
      progress: wait.percent,
    };
  if (accessibility.missing)
    return { sign: "ready", text: "Allow Accessibility", fix: shortcuts("permissions") };
  if (desktop.canAsk) {
    const text = desktop.missing === "pasting" ? "Allow Voocl to paste" : "Allow shortcuts";
    return { sign: "ready", text, fix: shortcuts("permissions") };
  }
  if (pushToTalk === "")
    return { sign: "ready", text: "No dictation shortcut", fix: shortcuts("shortcut") };
  return { sign: "ready", text: "Ready", detail: modeNames[settings.mode] };
}
