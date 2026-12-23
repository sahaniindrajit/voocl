const levels = [0, 140, 280, 70, 210, 350, 105];

/**
 * A small loop of what Voocl does: in a message, the floating bar listens,
 * then the sentence appears where the cursor was. It starts and rests on the
 * sentence.
 */
export function WelcomeDemo() {
  return (
    <div
      aria-hidden="true"
      className="relative mx-auto h-40 w-full max-w-[26rem] rounded-lg border border-rule bg-paper text-left shadow-[0_1px_2px_rgb(0_0_0/0.04),0_8px_24px_-12px_rgb(0_0_0/0.18)]"
    >
      <div className="flex items-center gap-2 border-b border-rule px-4 py-2.5 text-sm">
        <span className="grid size-5 place-items-center rounded-full bg-wash text-[10px] font-semibold text-pencil ring-1 ring-rule">
          P
        </span>
        <span className="font-semibold">Priya</span>
        <span className="ml-auto text-xs text-pencil">Message</span>
      </div>
      <p className="px-4 py-3 leading-6">
        <span className="inline-block animate-[demo-text_8s_ease-out_infinite] motion-reduce:animate-none">
          Sure, let’s move the review to Thursday.
        </span>
        <span className="ml-px inline-block h-5 w-px translate-y-1 animate-[demo-caret_1s_steps(1)_infinite] bg-ink" />
      </p>
      <div className="absolute inset-x-0 bottom-3 flex justify-center">
        <div className="flex h-8 animate-[demo-bar_8s_ease-out_infinite] items-center gap-[3px] rounded-full bg-[oklch(0.2_0.008_265)] px-3.5 opacity-0 shadow-lg ring-1 shadow-black/25 ring-white/12 motion-reduce:animate-none">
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
