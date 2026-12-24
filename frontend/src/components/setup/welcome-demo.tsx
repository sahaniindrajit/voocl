import { PauseIcon, PlayIcon } from "@phosphor-icons/react";
import { useState } from "react";
import { AppIcon } from "@/components/app-icon";
import { Strike } from "@/components/struck";
import { Button } from "@/components/ui/button";
import { useShortcuts } from "@/hooks/use-shortcuts";

/** Every loop stops with reduced motion, on the resting frame. */
const loop = "motion-reduce:animate-none";

/** The five bars of the voice: their height at rest, as in the logo, and a delay, so they move out of step. */
const levels = [
  { rest: 0.4, delay: 0 },
  { rest: 0.75, delay: 140 },
  { rest: 1, delay: 280 },
  { rest: 0.6, delay: 70 },
  { rest: 0.3, delay: 210 },
];

/** A bar of the voice at its tallest. */
const level = "h-3.5 w-[3px] rounded-full bg-[#86E3B4] xl:h-6 xl:w-1";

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
 * again, word by word. Reduced motion shows the resting frame, and a
 * button on the card's corner stops it.
 */
export function WelcomeDemo() {
  const { pushToTalk } = useShortcuts();
  const first = pushToTalk.split(" or ")[0] ?? "";
  const held = (first === "" ? "Ctrl + Alt" : first).split(/\s*\+\s*/);
  const [paused, setPaused] = useState(false);
  return (
    <div
      className={`relative mx-auto w-full max-w-[32rem] xl:max-w-[36.25rem] ${paused ? "[&_*]:[animation-play-state:paused]!" : ""}`}
    >
      <Button
        variant="icon"
        aria-label={paused ? "Play the demo" : "Pause the demo"}
        className="absolute top-3 right-3 motion-reduce:hidden [&_svg]:size-3.5"
        onClick={() => {
          setPaused(!paused);
        }}
      >
        {paused ? <PlayIcon weight="fill" /> : <PauseIcon weight="fill" />}
      </Button>
      <div
        aria-hidden="true"
        className="rounded-xl border border-outline bg-paper text-left shadow-float"
      >
        <p className="flex items-center gap-2.5 border-b border-rule px-5 py-3.5 text-md font-semibold xl:text-base shorter:py-2.5">
          <AppIcon name="Slack" />
          Priya
        </p>
        <div className="px-5 py-5 shorter:py-4">
          <p className="w-fit max-w-[80%] rounded-lg rounded-tl-sm bg-wash px-3.5 py-2 text-md xl:text-heading">
            Are we still on for Monday?
          </p>
          <div className="mt-5 grid min-h-19 items-start rounded-float border border-line px-4 py-3 text-base xl:min-h-30 xl:px-5.5 xl:py-4.5 xl:text-lg shorter:mt-3">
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
    <div aria-hidden="true" className="mt-5 flex justify-center shorter:mt-3">
      <div className="flex h-10 items-center gap-3 rounded-full bg-[oklch(0.2_0.008_265)] pr-4.5 pl-2.5 shadow-[0_6px_16px_rgb(0_0_0/0.25)] xl:h-14 xl:gap-4 xl:pr-6 xl:pl-3.5 dark:bg-[oklch(0.27_0.007_265)] dark:shadow-[0_6px_16px_rgb(0_0_0/0.5),inset_0_0_0_1px_rgb(255_255_255/0.12)]">
        <span className="flex gap-1">
          {keys.map((key) => (
            <kbd
              key={key}
              className={`grid h-5 min-w-5 animate-[demo-keys_10s_linear_infinite] place-items-center rounded-sm border border-b-2 border-white/20 bg-white/[0.06] px-1.5 font-sans text-xs leading-none font-medium text-white/80 xl:h-7 xl:min-w-7 xl:px-2 xl:text-sm ${loop}`}
            >
              {key}
            </kbd>
          ))}
        </span>
        {/* The voice at rest, still, and while the keys are held, moving. */}
        <span className="grid *:[grid-area:1/1]">
          <span
            className={`flex animate-[demo-rest_10s_linear_infinite] items-center gap-[3px] ${loop}`}
          >
            {levels.map(({ rest, delay }) => (
              <span
                key={delay}
                style={{ transform: `scaleY(${String(rest)})` }}
                className={level}
              />
            ))}
          </span>
          <span
            className={`flex animate-[demo-wave_10s_linear_infinite] items-center gap-[3px] opacity-0 ${loop}`}
          >
            {levels.map(({ delay }) => (
              <span
                key={delay}
                style={{ animationDelay: `${String(delay)}ms` }}
                className={`${level} animate-[demo-level_420ms_ease-in-out_infinite] ${loop}`}
              />
            ))}
          </span>
        </span>
      </div>
    </div>
  );
}

/** The text cursor at the end of the text, blinking. */
function Caret() {
  return (
    <span className="ml-px inline-block h-[1.2em] w-px translate-y-[0.2em] animate-[demo-caret_1s_steps(1)_infinite] bg-voice motion-reduce:animate-none" />
  );
}
