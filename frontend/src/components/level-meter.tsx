import { kept } from "@/hooks/use-microphones";

const steps = Array.from({ length: 16 }, (_, i) => (i + 1) / 17);

/** How loud the microphone is, from 0 to 1, as a short row of bars. */
export function LevelMeter({ level }: { level: number }) {
  return (
    <span aria-hidden="true" className="flex h-4 gap-0.5">
      {steps.map((step) => (
        <span
          key={step}
          className={`w-1 rounded-full transition-colors duration-75 ${level >= step ? "bg-leaf" : "bg-rule"}`}
        />
      ))}
    </span>
  );
}

/**
 * How tall a bar of the wave is, in percent. Speech is mostly quiet, so the
 * square root spreads it out; the cap keeps loud parts from all looking alike.
 */
function barHeight(level: number): number {
  return Math.round(Math.min(0.8, Math.sqrt(Math.max(0, level)) * 0.85) * 100);
}

/**
 * The last moments of sound as a wave, newest on the right, in the logo's
 * bars: round ends, and gaps half as wide as the bars. Quiet bars are short
 * grey stubs.
 */
export function LevelWave({ recent }: { recent: number[] }) {
  const padded = [...Array<number>(Math.max(kept - recent.length, 0)).fill(0), ...recent];
  return (
    <span aria-hidden="true" className="flex h-12 w-full items-center gap-[0.7%]">
      {padded.map((level, i) => {
        const loud = level >= 0.04;
        return (
          <span
            // The bars stay in place; only their heights change.
            key={i}
            style={{ height: loud ? `max(3px, ${String(barHeight(level))}%)` : "3px" }}
            className={`flex-1 rounded-full transition-[height] duration-[80ms] ease-out ${loud ? "bg-leaf" : "bg-control"}`}
          />
        );
      })}
    </span>
  );
}
