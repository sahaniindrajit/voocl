import { useShortcuts } from "@/hooks/use-shortcuts";

/** The delays of the five bars of the voice, so they move out of step. */
const levels = [0, 140, 280, 70, 210];

/** What's said in the demo; true marks what cleanup takes out. */
const said: [string, boolean][] = [
  ["Um,", true],
  ["let’s move the review to,", false],
  ["uh, Wednesday, no,", true],
  ["Thursday.", false],
];

/**
 * A small loop of what Voocl does, 9 s long: in a chat, the floating bar
 * shows the held keys and the voice while the spoken words appear in grey,
 * the filler words are struck out, and the clean sentence takes their place
 * as the bar goes. It starts and rests on the clean sentence, which is also
 * all that shows with reduced motion.
 */
export function WelcomeDemo() {
  const { pushToTalk } = useShortcuts();
  const first = pushToTalk.split(" or ")[0] ?? "";
  const held = (first === "" ? "Ctrl + Alt" : first).split(/\s*\+\s*/);
  const loop = "motion-reduce:animate-none";
  return (
    <div
      aria-hidden="true"
      className="relative mx-auto w-full max-w-[30rem] rounded-lg border border-rule bg-paper text-left shadow-[0_1px_2px_rgb(0_0_0/0.04),0_8px_24px_-12px_rgb(0_0_0/0.18)] dark:border-white/8 dark:shadow-[0_8px_24px_rgb(0_0_0/0.4)]"
    >
      <div className="flex items-center gap-2 border-b border-rule px-4 py-2.5 text-sm">
        <span className="grid size-5 place-items-center rounded-full bg-wash text-xs font-semibold text-pencil ring-1 ring-rule">
          P
        </span>
        <span className="font-semibold">Priya</span>
      </div>
      <div className="px-4 pt-3 pb-4">
        <p className="w-fit max-w-[80%] rounded-lg rounded-tl-sm bg-wash px-3 py-1.5 text-sm">
          Are we still on for Wednesday?
        </p>
        <div className="mt-3 grid min-h-11 items-center rounded-md border border-line px-3 py-2.5 text-md">
          <p className={`animate-[demo-said_9s_linear_infinite] opacity-0 [grid-area:1/1] ${loop}`}>
            {said.map(([words, out], i) => (
              <span key={words}>
                {i > 0 && " "}
                <span
                  className={
                    out
                      ? `animate-[demo-strike_9s_linear_infinite] bg-[linear-gradient(var(--pencil),var(--pencil))] bg-[length:0%_1.5px] bg-[position:0_58%] bg-no-repeat text-pencil ${loop}`
                      : "text-ink/70"
                  }
                >
                  {words}
                </span>
              </span>
            ))}
            <Caret />
          </p>
          <p className={`animate-[demo-clean_9s_linear_infinite] [grid-area:1/1] ${loop}`}>
            Let’s move the review to Thursday.
            <Caret />
          </p>
        </div>
      </div>
      {/* The bar floats 12 px under the card, clear of its outline. */}
      <div className="absolute inset-x-0 top-full mt-3 flex justify-center">
        <div
          className={`flex h-8 animate-[demo-bar_9s_linear_infinite] items-center gap-2.5 rounded-full bg-[oklch(0.2_0.008_265)] pr-3.5 pl-1.5 opacity-0 shadow-lg ring-1 shadow-black/25 ring-white/12 dark:bg-[oklch(0.32_0.007_265)] dark:shadow-black/50 ${loop}`}
        >
          <span className="flex gap-1">
            {held.map((key) => (
              <kbd
                key={key}
                className="grid h-5 min-w-5 place-items-center rounded-[5px] border border-b-2 border-white/20 bg-white/10 px-1.5 font-sans text-xs leading-none font-medium text-white"
              >
                {key}
              </kbd>
            ))}
          </span>
          <span className="flex items-center gap-[3px]">
            {levels.map((delay) => (
              <span
                key={delay}
                style={{ animationDelay: `${String(delay)}ms` }}
                className="h-3.5 w-[3px] animate-[demo-level_420ms_ease-in-out_infinite] rounded-full bg-brand-ink"
              />
            ))}
          </span>
        </div>
      </div>
    </div>
  );
}

/** The text cursor at the end of the text, blinking. */
function Caret() {
  return (
    <span className="ml-px inline-block h-4.5 w-px translate-y-[3px] animate-[demo-caret_1s_steps(1)_infinite] bg-brand-ink" />
  );
}
