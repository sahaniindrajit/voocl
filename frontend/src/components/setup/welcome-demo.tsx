import { PauseIcon, PlayIcon } from "@phosphor-icons/react";
import { useState } from "react";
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
const level = "h-4 w-[3px] rounded-full bg-[#f4f4f2]";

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
 * A small loop of what Voocl does, 10 s long. It rests longest on what was
 * said with the filler words struck out, then shows the clean sentence, and
 * then the floating bar under it comes alive with the held keys and the voice
 * while the spoken words appear again, word by word. Reduced motion shows the
 * resting frame, and a button next to the bar stops it.
 */
export function WelcomeDemo() {
  const { pushToTalk } = useShortcuts();
  const first = pushToTalk.split(" or ")[0] ?? "";
  const held = (first === "" ? "Ctrl + Alt" : first).split(/\s*\+\s*/);
  const [paused, setPaused] = useState(false);
  return (
    <div className={`group/demo ${paused ? "[&_*]:[animation-play-state:paused]!" : ""}`}>
      <div
        aria-hidden="true"
        className="grid items-start text-hero type-display [--strike-width:3px] max-sm:text-figure max-sm:[--strike-width:2px] xl:text-[4rem] xl:leading-[4.25rem] shorter:text-2xl"
      >
        <Spoken />
        <p className={`animate-[demo-clean_10s_linear_infinite] opacity-0 [grid-area:1/1] ${loop}`}>
          Let’s move the review to Thursday.
          <Caret />
        </p>
      </div>
      <div className="mt-9 flex items-center gap-2 shorter:mt-6">
        <FloatingBar keys={held} />
        <Button
          variant="icon"
          aria-label={paused ? "Play the demo" : "Pause the demo"}
          className="opacity-0 transition-opacity group-hover/demo:opacity-100 focus-visible:opacity-100 motion-reduce:hidden [&_svg]:size-3.5 [@media(hover:none)]:opacity-100"
          onClick={() => {
            setPaused(!paused);
          }}
        >
          {paused ? <PlayIcon weight="fill" /> : <PauseIcon weight="fill" />}
        </Button>
      </div>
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
 * The floating bar under the sentence: near-black in both themes; in dark a
 * step lighter than the frame with a white 12% outline, so it stands out.
 */
function FloatingBar({ keys }: { keys: string[] }) {
  return (
    <div aria-hidden="true" className="flex">
      <div className="flex h-10 items-center gap-3 rounded-full bg-[#181817] pr-4.5 pl-2.5 shadow-[0_3px_10px_rgb(0_0_0/0.2)] dark:bg-[#2d2d2b] dark:shadow-[0_6px_16px_rgb(0_0_0/0.5),inset_0_0_0_1px_rgb(255_255_255/0.12)]">
        <span className="flex gap-1">
          {keys.map((key) => (
            <kbd
              key={key}
              className={`grid h-5 min-w-5 animate-[demo-keys_10s_linear_infinite] place-items-center rounded-sm border border-b-2 border-white/20 bg-white/[0.06] px-1.5 font-sans text-xs leading-none font-medium text-white/80 ${loop}`}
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
    <span className="ml-[0.06em] inline-block h-[0.95em] w-[max(1px,0.045em)] translate-y-[0.12em] animate-[demo-caret_1s_steps(1)_infinite] bg-voice motion-reduce:animate-none" />
  );
}
