import { FireIcon } from "@phosphor-icons/react";
import type { UsageStreak } from "@/hooks/use-usage";

/** Days in a row with a dictation, with a flame while there's a streak. */
export function StreakLine({ streak }: { streak: UsageStreak }) {
  const on = streak.current > 0;
  return (
    <p className="flex items-center gap-2">
      <FireIcon
        className={`size-5 ${on ? "text-flame" : "text-control"}`}
        weight={on ? "fill" : "regular"}
        aria-hidden="true"
      />
      <span className="font-semibold tabular-nums">
        {on
          ? `${streak.current.toLocaleString()} ${streak.current === 1 ? "day" : "days"} in a row`
          : "No streak right now"}
      </span>
    </p>
  );
}
