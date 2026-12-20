const steps = Array.from({ length: 16 }, (_, i) => (i + 1) / 17);

/** How loud the microphone is, from 0 to 1. */
export function LevelMeter({ level }: { level: number }) {
  return (
    <span aria-hidden="true" className="flex h-4 gap-0.5">
      {steps.map((step) => (
        <span key={step} className={`w-1 rounded-full ${level >= step ? "bg-live" : "bg-rule"}`} />
      ))}
    </span>
  );
}
