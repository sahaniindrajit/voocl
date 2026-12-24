/** How tall the bars are, in percent: a sentence that swells and fades. */
const bars = [
  7, 12, 24, 40, 26, 14, 30, 58, 84, 62, 100, 70, 44, 78, 52, 30, 18, 36, 24, 12, 7,
] as const;

/** The voice at rest: a drawn waveform across its box, fading to both ends, where there's nothing said yet. */
export function RestingVoice({ className = "" }: { className?: string }) {
  const middle = (bars.length - 1) / 2;
  return (
    <div aria-hidden="true" className={`flex min-w-0 items-center justify-between ${className}`}>
      {bars.map((height, i) => (
        <span
          // A drawing: its bars never change places.
          key={`${String(i)}-${String(height)}`}
          data-mark=""
          className="w-1.5 rounded-full bg-voice"
          style={{
            height: `max(0.375rem, ${String(height)}%)`,
            opacity: 1 - 0.65 * Math.max(Math.abs(i - middle) / middle - 0.25, 0),
          }}
        />
      ))}
    </div>
  );
}
