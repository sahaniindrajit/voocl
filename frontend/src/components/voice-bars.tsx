import { cn } from "cn";

/** How tall each bar of the voice is at rest, and how far out of step it moves. */
const bars = [
  { rest: 0.36, delay: 0 },
  { rest: 0.72, delay: 140 },
  { rest: 1, delay: 280 },
  { rest: 0.56, delay: 70 },
  { rest: 0.28, delay: 210 },
];

type VoiceBarsProps = {
  /** Moving, as while Voocl listens; otherwise still. */
  live?: boolean;
  className?: string;
};

/**
 * Voocl's sign for the voice: five round bars around a middle line. Still at
 * rest, moving while it listens; with reduced motion they stay still.
 */
export function VoiceBars({ live = false, className }: VoiceBarsProps) {
  return (
    <span
      aria-hidden="true"
      className={cn("inline-flex h-4 shrink-0 items-center gap-[2px] text-voice", className)}
    >
      {bars.map(({ rest, delay }) => (
        <span
          key={delay}
          data-mark=""
          style={{
            height: `${String(rest * 100)}%`,
            animationDelay: `-${String(delay)}ms`,
          }}
          className={cn(
            "w-[2px] rounded-full bg-current",
            live &&
              "h-full! animate-[demo-level_520ms_ease-in-out_infinite] motion-reduce:h-1/2! motion-reduce:animate-none",
          )}
        />
      ))}
    </span>
  );
}
