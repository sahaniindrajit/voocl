import { kept } from "@/hooks/use-microphones";

const steps = Array.from({ length: 16 }, (_, i) => (i + 1) / 17);

/** How loud the microphone is, from 0 to 1, as a short row of bars. */
export function LevelMeter({ level }: { level: number }) {
  return (
    <span aria-hidden="true" className="flex h-4 gap-0.5">
      {steps.map((step) => (
        <span
          key={step}
          className={`w-1 rounded-full transition-colors duration-75 ${level >= step ? "bg-voice" : "bg-line"}`}
        />
      ))}
    </span>
  );
}

/** The quietest level drawn above the idle line, in decibels below full scale. */
const floor = -48;

/** The tallest a bar gets, in percent of the box, at full scale; speech peaks near 70%. */
const tallest = 96;

/**
 * How tall a bar of the wave is, from 0 to 1. Loudness is heard on a log
 * scale, so the level, an RMS, is drawn in decibels, and cubed, so quiet
 * sounds stay small and speech rises and falls instead of filling the box.
 */
function barHeight(level: number): number {
  if (level <= 0) return 0;
  const db = 20 * Math.log10(Math.min(level, 1));
  const share = Math.max(0, Math.min(1, (db - floor) / -floor));
  return share ** 3;
}

/**
 * The last moments of sound as a rolling wave, newest on the right: bars 3 px
 * wide and 3 px apart across the whole card, from the start, in the voice's
 * green (forest in light, mint in dark). Quiet bars are low, 6 px, at half
 * strength, so silence reads as one continuous row rather than dots; sound
 * grows them both ways from the middle, with speech peaking near 70% of the
 * box, and they ease back down. Every bar fades toward the left, older
 * sound to 30% of its strength.
 */
export function LevelWave({ recent }: { recent: number[] }) {
  const padded = [...Array<number>(Math.max(kept - recent.length, 0)).fill(0), ...recent];
  const last = Math.max(padded.length - 1, 1);
  return (
    <span aria-hidden="true" className="flex h-20 w-full items-center justify-between">
      {padded.map((level, i) => {
        const height = barHeight(level) * tallest;
        // Above the 6 px of a quiet bar, out of 80.
        const loud = height >= 7.5;
        const ramp = 0.3 + (0.7 * i) / last;
        return (
          <span
            // The bars stay in place; only their heights change.
            key={i}
            style={{
              height: loud ? `${height.toFixed(1)}%` : "6px",
              opacity: loud ? ramp : ramp * 0.5,
            }}
            className="w-[3px] shrink-0 rounded-full bg-voice transition-[height,opacity] duration-[120ms] ease-out"
          />
        );
      })}
    </span>
  );
}
