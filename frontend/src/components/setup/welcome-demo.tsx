const levels = [0, 140, 280, 70, 210, 350, 105];

/** What's said in the demo; true marks what cleanup takes out. */
const said: [string, boolean][] = [
  ["Um,", true],
  ["let’s move the review to,", false],
  ["uh, Wednesday, no,", true],
  ["Thursday.", false],
];

/**
 * A small loop of what Voocl does, 9 s long: in a chat, the floating bar
 * listens while the spoken words appear in grey, the filler words are struck
 * out, and the clean sentence takes their place. It starts and rests on the
 * clean sentence, which is also all that shows with reduced motion.
 */
export function WelcomeDemo() {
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
                      ? `animate-[demo-strike_9s_linear_infinite] bg-[linear-gradient(color-mix(in_oklab,var(--live)_65%,transparent),color-mix(in_oklab,var(--live)_65%,transparent))] bg-[length:0%_1.5px] bg-[position:0_58%] bg-no-repeat text-pencil ${loop}`
                      : "text-pencil"
                  }
                >
                  {words}
                </span>
              </span>
            ))}
          </p>
          <p className={`animate-[demo-clean_9s_linear_infinite] [grid-area:1/1] ${loop}`}>
            Let’s move the review to Thursday.
            <span className="ml-px inline-block h-4.5 w-px translate-y-[3px] animate-[demo-caret_1s_steps(1)_infinite] bg-ink" />
          </p>
        </div>
      </div>
      <div className="absolute inset-x-0 -bottom-4 flex justify-center">
        <div
          className={`flex h-8 animate-[demo-bar_9s_linear_infinite] items-center gap-[3px] rounded-full bg-[oklch(0.2_0.008_265)] px-3.5 opacity-0 shadow-lg ring-1 shadow-black/25 ring-white/12 dark:bg-[oklch(0.32_0.007_265)] dark:ring-white/25 ${loop}`}
        >
          {levels.map((delay) => (
            <span
              key={delay}
              style={{ animationDelay: `${String(delay)}ms` }}
              className="h-3.5 w-[3px] animate-[demo-level_420ms_ease-in-out_infinite] rounded-full bg-white"
            />
          ))}
        </div>
      </div>
    </div>
  );
}
