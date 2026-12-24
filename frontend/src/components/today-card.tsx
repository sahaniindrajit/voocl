import { ClockCounterClockwiseIcon, MicrophoneIcon } from "@phosphor-icons/react";
import { useState } from "react";
import { Keys } from "@/components/keys";
import type { Totals } from "@/hooks/use-usage";
import { useShortcuts } from "@/hooks/use-shortcuts";
import { count, savedLabel } from "@/lib/format";
import { hourName } from "@/lib/usage-chart";

/** The day starts here on the card, unless something was dictated earlier. */
const morning = 6;

type TodayCardProps = {
  today: Totals;
  /** Words by hour, from midnight. */
  hours: number[];
  now: Date;
};

/**
 * Today at a glance: the words as the page's one large number, over the day
 * drawn as a voice, a bar for each hour around a middle line. Hours without
 * words, and those still to come, are dots.
 */
export function TodayCard({ today, hours, now }: TodayCardProps) {
  const { pushToTalk } = useShortcuts();
  return (
    <section
      aria-label="Today"
      className="relative flex min-h-52 min-w-0 flex-col overflow-hidden rounded-lg border border-tint-line bg-tint px-5 pt-4.5 pb-3.5"
    >
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-sm font-medium text-pencil">Today</h2>
          <p className="mt-1.5 flex items-baseline gap-2">
            <span className="type-display text-hero tabular-nums">
              {today.words.toLocaleString()}
            </span>
            <span className="text-heading font-medium text-pencil">
              {today.words === 1 ? "word" : "words"}
            </span>
          </p>
        </div>
        {today.words > 0 ? (
          <ul className="space-y-1.5 text-right text-sm text-pencil">
            <li className="flex items-center justify-end gap-1.5">
              {count(today.dictations, "dictation")}
              <MicrophoneIcon className="size-4 text-leaf" weight="fill" aria-hidden="true" />
            </li>
            {today.savedSeconds >= 1 && (
              <li className="flex items-center justify-end gap-1.5">
                {savedLabel(today.savedSeconds)} saved
                <ClockCounterClockwiseIcon
                  className="size-4 text-leaf"
                  weight="bold"
                  aria-hidden="true"
                />
              </li>
            )}
          </ul>
        ) : (
          pushToTalk !== "" && (
            <p className="text-sm text-pencil">
              Hold <Keys shortcut={pushToTalk} muted className="mx-0.5" /> to start
            </p>
          )
        )}
      </div>
      <DayVoice hours={hours} now={now.getHours()} />
    </section>
  );
}

/** The day as a voice. Pointing at an hour says its words under it. */
function DayVoice({ hours, now }: { hours: number[]; now: number }) {
  const [active, setActive] = useState<number>();
  const early = hours.findIndex((words) => words > 0);
  const from = early === -1 ? morning : Math.min(early, morning);
  const shown = Array.from({ length: 24 - from }, (_, i) => from + i);
  const top = Math.max(...hours, 1);
  const busiest = hours.indexOf(top);
  const at = (hour: number) => ((hour - from + 0.5) / shown.length) * 100;
  const ticks = [9, 12, 15, 18, 21];
  const words = active === undefined ? 0 : (hours[active] ?? 0);
  return (
    <div
      role="img"
      aria-label={
        early === -1 ? "Nothing dictated yet" : `Words by hour, most from ${span(busiest)}`
      }
      className="mt-auto pt-3"
      onPointerLeave={() => {
        setActive(undefined);
      }}
    >
      <div className="flex h-18 items-center">
        {shown.map((hour) => {
          const spoken = hours[hour] ?? 0;
          let color = "bg-voice";
          if (hour === now) color = "bg-leaf";
          if (spoken === 0) color = hour === now ? "bg-leaf" : "bg-voice/35";
          return (
            <span
              key={hour}
              className="flex h-full flex-1 items-center justify-center"
              onPointerEnter={() => {
                setActive(hour);
              }}
            >
              <span
                style={{
                  height: spoken === 0 ? undefined : `max(18%, ${String((spoken / top) * 100)}%)`,
                }}
                className={`w-[38%] max-w-3 min-w-1 rounded-full transition-opacity duration-150 ${color} ${
                  spoken === 0 ? "aspect-square" : ""
                } ${active !== undefined && active !== hour ? "opacity-45" : ""}`}
              />
            </span>
          );
        })}
      </div>
      <div aria-hidden="true" className="relative mt-2 h-4 text-xs text-pencil tabular-nums">
        {active === undefined ? (
          ticks.map((hour) => (
            <span
              key={hour}
              className="absolute -translate-x-1/2 whitespace-nowrap"
              style={{ left: `${String(at(hour))}%` }}
            >
              {hourName(hour)}
            </span>
          ))
        ) : (
          <span
            className="absolute whitespace-nowrap"
            style={{
              left: `${String(at(active))}%`,
              transform: `translateX(-${String(at(active))}%)`,
            }}
          >
            <span className="font-semibold text-ink">{count(words, "word")}</span> · {span(active)}
          </span>
        )}
      </div>
    </div>
  );
}

/** An hour for reading, such as "2 PM to 3 PM". */
const span = (hour: number) => `${hourName(hour)} to ${hourName((hour + 1) % 24)}`;
