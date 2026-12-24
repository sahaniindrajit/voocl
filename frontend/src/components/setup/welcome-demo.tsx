import { AppIcon } from "@/components/app-icon";
import { Strike } from "@/components/struck";
import { useShortcuts } from "@/hooks/use-shortcuts";

/** Every loop stops with reduced motion, on the resting frame. */
const loop = "motion-reduce:animate-none";

/** The delays of the five bars of the voice, so they move out of step. */
const levels = [0, 140, 280, 70, 210];

/** What's said in the demo, in runs; true marks what cleanup takes out. */
const said: [string, boolean][] = [
  ["Um,", true],
  ["let’s move the review to", false],
  ["Wednesday, no,", true],
  ["Thursday.", false],
];

/** The words in order, each with whether it's taken out and its run. */
const words = said.flatMap(([run, out], r) => run.split(" ").map((word) => ({ word, out, r })));

/**
 * When each word appears as it's spoken again, in % of the loop: one every
 * 2%, from 64% on. Each word is hidden for the 20% before (keyframes
 * demo-word), shifted to its time by a negative delay so the loop starts
 * mid-way; the caret after it shows for its 2% (demo-at).
 */
const shownAt = (i: number) => 64 + 2 * i;
/** The delay that puts the 0% keyframe at a time of the loop: negative, so it runs at once. */
const loopDelay = (at: number) => `${String((at - 100) / 10)}s`;

/**
 * A small loop of what Voocl does, 10 s long, in a chat. It rests longest on
 * what was said with the filler words struck out, then shows the clean
 * sentence, and then the floating bar, which waits 20 px under the card,
 * comes alive with the held keys and the voice while the spoken words appear
 * again, word by word. Reduced motion shows the resting frame.
 */
export function WelcomeDemo() {
  const { pushToTalk } = useShortcuts();
  const first = pushToTalk.split(" or ")[0] ?? "";
  const held = (first === "" ? "Ctrl + Alt" : first).split(/\s*\+\s*/);
  return (
    <div aria-hidden="true" className="mx-auto w-full max-w-[32rem]">
      <div className="rounded-xl border border-outline bg-paper text-left shadow-float">
        <p className="flex items-center gap-2.5 border-b border-rule px-5 py-3.5 text-md font-semibold">
          <AppIcon name="Slack" />
          Priya
        </p>
        <div className="px-5 pt-5 pb-5">
          <p className="w-fit max-w-[80%] rounded-lg rounded-tl-sm bg-wash px-3.5 py-2 text-md">
            Are we still on for Wednesday?
          </p>
          <div className="mt-5 grid min-h-19 items-center rounded-[11px] border border-line px-4 py-3 text-base">
            <Spoken />
            <p
              className={`animate-[demo-clean_10s_linear_infinite] opacity-0 [grid-area:1/1] ${loop}`}
            >
              Let’s move the review to Thursday.
              <Caret />
            </p>
          </div>
        </div>
      </div>
      <FloatingBar keys={held} />
    </div>
  );
}

/** What was said, word by word as it's said again, with what cleanup takes out struck. */
function Spoken() {
  return (
    <p className={`animate-[demo-said_10s_linear_infinite] [grid-area:1/1] ${loop}`}>
      {said.map(([run, out], r) => {
        const inRun = words
          .map((w, i) => ({ ...w, i }))
          .filter((w) => w.r === r)
          .map(({ word, i }, k) => (
            <span key={word}>
              {k > 0 && " "}
              <span
                // demo-word shows the word at its 20%.
                style={{ animationDelay: loopDelay(shownAt(i) - 20) }}
                className={`animate-[demo-word_10s_linear_infinite] ${loop}`}
              >
                {word}
              </span>
              {i < words.length - 1 ? (
                <span
                  style={{ animationDelay: loopDelay(shownAt(i)) }}
                  className={`inline-block w-0 animate-[demo-at_10s_linear_infinite] opacity-0 ${loop}`}
                >
                  <Caret />
                </span>
              ) : (
                <span className={`inline-block w-0 animate-[demo-end_10s_linear_infinite] ${loop}`}>
                  <Caret />
                </span>
              )}
            </span>
          ));
        return (
          <span key={run}>
            {r > 0 && " "}
            {out ? (
              <Strike className={`animate-[demo-strike_10s_linear_infinite] text-pencil ${loop}`}>
                {inRun}
              </Strike>
            ) : (
              <span className="text-ink">{inRun}</span>
            )}
          </span>
        );
      })}
    </p>
  );
}

/**
 * The floating bar, 20 px under the card, never over it: near-black in both
 * themes; in dark a step lighter than the paper with a white 12% outline, so
 * it stands out from the canvas.
 */
function FloatingBar({ keys }: { keys: string[] }) {
  return (
    <div className="mt-5 flex justify-center">
      <div className="flex h-10 items-center gap-3 rounded-full bg-[oklch(0.2_0.008_265)] pr-4.5 pl-2.5 shadow-[0_6px_16px_rgb(0_0_0/0.25)] dark:bg-[oklch(0.27_0.007_265)] dark:shadow-[0_6px_16px_rgb(0_0_0/0.5),inset_0_0_0_1px_rgb(255_255_255/0.12)]">
        <span className="flex gap-1">
          {keys.map((key) => (
            <kbd
              key={key}
              className={`grid h-5 min-w-5 animate-[demo-keys_10s_linear_infinite] place-items-center rounded-[5px] border border-b-2 border-white/20 bg-white/[0.06] px-1.5 font-sans text-xs leading-none font-medium text-white/80 ${loop}`}
            >
              {key}
            </kbd>
          ))}
        </span>
        <span
          className={`flex [transform:scaleY(0.15)] animate-[demo-wave_10s_linear_infinite] items-center gap-[3px] opacity-70 ${loop}`}
        >
          {levels.map((delay) => (
            <span
              key={delay}
              style={{ animationDelay: `${String(delay)}ms` }}
              className={`h-3.5 w-[3px] animate-[demo-level_420ms_ease-in-out_infinite] rounded-full bg-[#86E3B4] ${loop}`}
            />
          ))}
        </span>
      </div>
    </div>
  );
}

/** The text cursor at the end of the text, blinking. */
function Caret() {
  return (
    <span className="ml-px inline-block h-4.5 w-px translate-y-[3px] animate-[demo-caret_1s_steps(1)_infinite] bg-voice motion-reduce:animate-none" />
  );
}
