import { ClockCounterClockwiseIcon, GaugeIcon, MicrophoneIcon } from "@phosphor-icons/react";
import { type KeyboardEvent, useState } from "react";
import { chartTip, TipText } from "@/components/chart-tip";
import { Keys } from "@/components/keys";
import { RestingVoice } from "@/components/resting-voice";
import type { Totals } from "@/hooks/use-usage";
import { Stage } from "@/components/page";
import { useShortcuts } from "@/hooks/use-shortcuts";
import { useWidth } from "@/hooks/use-width";
import { count, savedLabel } from "@/lib/format";
import { hourName } from "@/lib/usage-chart";

/** The day starts here on the card, unless something was dictated earlier. */
const morning = 6;

type TodayCardProps = {
  today: Totals;
  /** Words by hour, from midnight. */
  hours: number[];
  now: Date;
  /** The page's title says the time saved already: the speed stands in its place. */
  savedInTitle: boolean;
};

/**
 * Today at a glance: the words as its one
 * large number, and next to it the day drawn as a voice, a bar for each hour
 * around a middle line. Hours without words, and those still to come, are dots.
 */
export function TodayCard({ today, hours, now, savedInTitle }: TodayCardProps) {
  if (today.words === 0) return <NewDay />;
  return (
    <section aria-label="Today’s numbers" className="grid min-w-0">
      <Stage className="flex flex-wrap items-stretch gap-x-6 gap-y-3 px-5 pt-4 pb-3.5">
        <div className="flex min-w-38 flex-col">
          <h2 className="sr-only">Today</h2>
          <p>
            <span className="block text-[3rem] leading-[3.25rem] type-display @xl:text-hero">
              {today.words.toLocaleString()}
            </span>
            <span className="mt-0.5 block font-medium text-pencil">
              {today.words === 1 ? "word" : "words"} today
            </span>
          </p>
          <Facts today={today} savedInTitle={savedInTitle} />
        </div>
        <DayVoice hours={hours} now={now.getHours()} />
      </Stage>
    </section>
  );
}

/** Before the day's first words: how to start, next to the voice at rest. */
function NewDay() {
  const { pushToTalk } = useShortcuts();
  return (
    <section aria-label="Today’s numbers" className="grid min-w-0">
      <Stage className="flex items-center gap-8 px-5 py-5">
        <div className="shrink-0">
          <h2 className="text-figure type-display">Nothing yet today</h2>
          <p className="mt-1.5 text-pencil">
            {pushToTalk === "" ? (
              "Add a shortcut in Settings to start"
            ) : (
              <>
                Hold <Keys shortcut={pushToTalk} className="mx-0.5" /> in any app and talk
              </>
            )}
          </p>
        </div>
        <RestingVoice className="h-24 flex-1 @max-lg:hidden" />
      </Stage>
    </section>
  );
}

/** Under the number: the dictations, and the time saved or the speed. */
function Facts({ today, savedInTitle }: { today: Totals; savedInTitle: boolean }) {
  const line = "mt-auto space-y-1 pt-2 text-sm whitespace-nowrap text-white/85";
  return (
    <ul className={line}>
      <li className="flex items-center gap-2">
        <MicrophoneIcon className="size-4 text-pencil" weight="duotone" aria-hidden="true" />
        {count(today.dictations, "dictation")}
      </li>
      {savedInTitle && today.wordsPerMinute > 0 && (
        <li className="flex items-center gap-2">
          <GaugeIcon className="size-4 text-pencil" weight="duotone" aria-hidden="true" />
          {count(today.wordsPerMinute, "word")} a minute
        </li>
      )}
      {!savedInTitle && today.savedSeconds >= 1 && (
        <li className="flex items-center gap-2">
          <ClockCounterClockwiseIcon
            className="size-4 text-pencil"
            weight="duotone"
            aria-hidden="true"
          />
          {savedLabel(today.savedSeconds)} saved
        </li>
      )}
    </ul>
  );
}

/** An hour with this many words is as tall as the card allows at least, so a quiet day looks quiet. */
const busyHour = 120;

/** The tallest bar, in percent of the plot: over it is a band for the words of the hour pointed at. */
const tallest = 86;

/** Centered at a share of the plot, but with room for half of what's there on both sides. */
const within = (percent: number, half: string) =>
  `clamp(${half}, ${String(percent)}%, calc(100% - ${half}))`;

/** How wide an hour's bar is, in whole pixels, so all of them look the same: under half of its slot. */
const barWidth = (slot: number) => Math.round(Math.min(Math.max(slot * 0.44, 4), 14));

/**
 * The day as a voice. Pointing at an hour, or going to it with the arrow
 * keys, says its words in a band over the plot, with a guide down to its bar,
 * so they never cover another one. Screen readers get a list of the hours too.
 */
function DayVoice({ hours, now }: { hours: number[]; now: number }) {
  const [active, setActive] = useState<number>();
  const [ref, measured] = useWidth<HTMLDivElement>();
  const early = hours.findIndex((words) => words > 0);
  const from = early === -1 ? morning : Math.min(early, morning);
  const shown = Array.from({ length: 24 - from }, (_, i) => from + i);
  const most = Math.max(...hours, 0);
  const peak = hours.indexOf(most);
  const width = measured ?? shown.length * 24;
  // Whole pixels, so the bars are evenly apart; what's left over goes to both sides.
  const slot = Math.floor(width / shown.length);
  const start = (width - slot * shown.length) / 2;
  const bar = barWidth(slot);
  const at = (hour: number) => ((start + (hour - from + 0.5) * slot) / width) * 100;
  const share = (hour: number) => ((hours[hour] ?? 0) / Math.max(most, busyHour)) * tallest;
  const words = active === undefined ? 0 : (hours[active] ?? 0);
  const move = (e: KeyboardEvent) => {
    const at = active ?? now;
    const to = {
      ArrowLeft: active === undefined ? now : at - 1,
      ArrowRight: active === undefined ? now : at + 1,
      Home: from,
      End: 23,
    }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    setActive(Math.min(Math.max(to, from), 23));
  };
  return (
    <div className="flex min-w-52 flex-1 flex-col">
      <div
        ref={ref}
        role="application"
        tabIndex={0}
        aria-label={
          early === -1
            ? "Words by hour: nothing dictated yet"
            : `Words by hour, most from ${span(peak)}. Arrow keys go from hour to hour.`
        }
        className="relative min-h-22 flex-1 rounded-sm @xl:min-h-32"
        onKeyDown={move}
        onPointerMove={(e) => {
          const box = e.currentTarget.getBoundingClientRect();
          const i = Math.floor(((e.clientX - box.left) / box.width) * shown.length);
          setActive(shown[Math.min(Math.max(i, 0), shown.length - 1)]);
        }}
        onPointerLeave={() => {
          setActive(undefined);
        }}
        onBlur={() => {
          setActive(undefined);
        }}
      >
        <div aria-hidden="true" className="absolute inset-x-0 top-3 bottom-0">
          {shown.map((hour) => {
            const spoken = hours[hour] ?? 0;
            const color = hour === now ? "bg-white" : spoken === 0 ? "bg-voice/40" : "bg-voice";
            const wide = spoken === 0 ? Math.min(bar, 8) : bar;
            return (
              <span
                key={hour}
                data-mark={hour === now ? "on" : ""}
                style={{
                  width: wide,
                  left: Math.round(start + (hour - from + 0.5) * slot - wide / 2),
                  height: spoken === 0 ? wide : `max(${String(wide)}px, ${String(share(hour))}%)`,
                }}
                className={`absolute top-1/2 -translate-y-1/2 rounded-full transition-opacity duration-150 ${color} ${
                  active !== undefined && active !== hour ? "opacity-45" : ""
                }`}
              />
            );
          })}
          {active === undefined && most > 0 && (
            // What the bars are, said by the tallest one while none is pointed at.
            <p
              className="absolute -translate-x-1/2 text-xs whitespace-nowrap text-pencil tabular-nums"
              style={{
                left: within(at(peak), "2rem"),
                top: `calc(${String(50 - share(peak) / 2)}% - 1.25rem)`,
              }}
            >
              {count(most, "word")}
            </p>
          )}
          {active !== undefined && (
            <>
              <span
                className="absolute top-1 w-px -translate-x-1/2 bg-pencil/50"
                style={{
                  left: `${String(at(active))}%`,
                  height: `max(0px, calc(${String(50 - share(active) / 2)}% - 0.375rem))`,
                }}
              />
              <p
                className={`${chartTip} -top-5 -translate-x-1/2`}
                style={{ left: within(at(active), "6rem") }}
              >
                <TipText words={count(words, "word")} name={span(active)} />
              </p>
            </>
          )}
        </div>
      </div>
      <div aria-hidden="true" className="relative mt-1.5 h-4 text-xs text-pencil tabular-nums">
        {ticks.map(({ hour, wide }) => (
          <span
            key={hour}
            className={`absolute -translate-x-1/2 whitespace-nowrap ${wide ? "hidden @xl:block" : ""}`}
            style={{ left: `${String(at(hour))}%` }}
          >
            {hourName(hour)}
          </span>
        ))}
      </div>
      <p role="status" className="sr-only">
        {active !== undefined && `${span(active)}: ${count(words, "word")}`}
      </p>
      <ul className="sr-only">
        {shown
          .filter((hour) => (hours[hour] ?? 0) > 0)
          .map((hour) => (
            <li key={hour}>
              {span(hour)}: {count(hours[hour] ?? 0, "word")}
            </li>
          ))}
      </ul>
    </div>
  );
}

/** The hours named under the day; some only where there's room. */
const ticks = [
  { hour: 9, wide: false },
  { hour: 12, wide: true },
  { hour: 15, wide: false },
  { hour: 18, wide: true },
  { hour: 21, wide: false },
];

/** An hour for reading, such as "2 PM to 3 PM". */
const span = (hour: number) => `${hourName(hour)} to ${hourName((hour + 1) % 24)}`;
