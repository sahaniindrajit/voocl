import { ArrowRightIcon, WarningCircleIcon } from "@phosphor-icons/react";
import { Keys } from "@/components/keys";
import { VoiceBars } from "@/components/voice-bars";
import { useFix } from "@/hooks/use-fix";
import { useShortcuts } from "@/hooks/use-shortcuts";
import { type Status, useStatus } from "@/hooks/use-status";

const signs: Record<Status["sign"], string> = {
  ready: "text-voice",
  listening: "text-live",
  writing: "text-voice",
  downloading: "text-pencil",
};

/**
 * Says whether Voocl is ready, what it's doing, or what it still needs: the
 * state on the first line next to the voice's bars, and on the second how to
 * start, the model's download as a thin bar or, as a link with an arrow, what
 * fixes it. With a fix, all of it is the button: it opens the page, or
 * on that page goes to the field, or does it in place. No line ever truncates.
 */
export function StatusHint() {
  const status = useStatus();
  const { pushToTalk } = useShortcuts();
  const run = useFix();
  const fix = status.problem?.fix;
  const busy = status.sign === "listening" || status.sign === "writing";
  const first = (
    <span className="flex h-5 items-center gap-2.5 text-sm font-medium max-sm:justify-center">
      {/* In the column of the navigation's icons. */}
      <span className="grid w-[17px] shrink-0 place-items-center">
        {fix !== undefined ? (
          <WarningCircleIcon className="size-4.5 text-warn" weight="fill" aria-hidden="true" />
        ) : (
          <VoiceBars live={busy} className={`h-3.5 ${signs[status.sign]}`} />
        )}
      </span>
      <span
        className={`whitespace-nowrap max-sm:sr-only ${fix !== undefined ? "text-warn" : "text-ink"}`}
      >
        {status.text}
        {status.detail !== undefined && ` · ${status.detail}`}
      </span>
    </span>
  );
  const second = "mt-0.5 flex h-6 items-center pl-[27px] text-sm max-sm:hidden";
  const box = "block w-full rounded-md py-1.5 pl-2.5 text-left max-sm:pl-0";
  return (
    // In a very low window, such as one zoomed in, it only shows when something is wrong.
    <div aria-live="polite" className={fix === undefined ? "[@media(height<27.5rem)]:hidden" : ""}>
      {fix !== undefined ? (
        <button
          type="button"
          className={`${box} group/status transition-colors hover:bg-fill-soft`}
          onClick={() => {
            run(fix);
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
          <p className={`${second} gap-1.5 text-pencil`}>
            {status.progress !== undefined ? (
              <span
                role="progressbar"
                aria-label="Speech model"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={status.progress}
                className="block h-1 w-full overflow-hidden rounded-full bg-track"
              >
                <span
                  className="block h-full rounded-full bg-voice transition-[width] duration-300"
                  style={{ width: `${String(status.progress)}%` }}
                />
              </span>
            ) : (
              pushToTalk !== "" && (
                <>
                  Hold <Keys shortcut={pushToTalk} />
                </>
              )
            )}
          </p>
        </div>
      )}
    </div>
  );
}
