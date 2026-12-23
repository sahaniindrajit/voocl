import { kept } from "@/hooks/use-microphones";

const steps = Array.from({ length: 16 }, (_, i) => (i + 1) / 17);

/** How loud the microphone is, from 0 to 1, as a short row of bars. */
export function LevelMeter({ level }: { level: number }) {
  return (
    <span aria-hidden="true" className="flex h-4 gap-0.5">
      {steps.map((step) => (
        <span
          key={step}
          className={`w-1 rounded-full transition-colors duration-75 ${level >= step ? "bg-brand-ink" : "bg-line"}`}
        />
      ))}
    </span>
  );
}

/** The quietest level drawn above the idle line, in decibels below full scale. */
const floor = -48;

/**
 * How tall a bar of the wave is, from 0 to 1 of the most it may be. Loudness
 * is heard on a log scale, so the level, an RMS, is drawn in decibels.
 */
function barHeight(level: number): number {
  if (level <= 0) return 0;
  const db = 20 * Math.log10(Math.min(level, 1));
  return Math.max(0, Math.min(1, (db - floor) / -floor));
}

/**
 * The last moments of sound as a rolling wave, newest on the right: bars 3 px
 * wide and 3 px apart across the whole card, from the start. Quiet bars are a
 * 2 px line in a faint logo green; sound grows them both ways from the middle,
 * up to 70% of the box, in the full green. The same in both themes.
 */
export function LevelWave({ recent }: { recent: number[] }) {
  const padded = [...Array<number>(Math.max(kept - recent.length, 0)).fill(0), ...recent];
  return (
    <span aria-hidden="true" className="flex h-20 w-full items-center justify-between">
      {padded.map((level, i) => {
        const height = barHeight(level);
        const loud = height > 0.04;
        return (
          <span
            // The bars stay in place; only their heights change.
            key={i}
            style={{ height: loud ? `max(2px, ${String(Math.round(height * 70))}%)` : "2px" }}
            className={`w-[3px] shrink-0 rounded-full transition-[height] duration-[80ms] ease-out ${
              loud ? "bg-brand-ink" : "bg-brand-ink/25"
            }`}
          />
        );
      })}
    </span>
  );
}
