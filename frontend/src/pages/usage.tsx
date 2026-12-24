import {
  CalendarCheckIcon,
  ChartBarIcon,
  CoinsIcon,
  FireIcon,
  GaugeIcon,
  type Icon,
  MicrophoneIcon,
  StarIcon,
  TextAaIcon,
  TrophyIcon,
} from "@phosphor-icons/react";
import { type ReactNode, useState } from "react";
import { ActivityCalendar, ActivityLegend } from "@/components/activity-calendar";
import { EmptyState } from "@/components/empty-state";
import { Figure } from "@/components/figure";
import { Keys } from "@/components/keys";
import { LoadError } from "@/components/load-error";
import { card, groupLabel, Page, Stage } from "@/components/page";
import { StreakLine } from "@/components/streak";
import { TopApps } from "@/components/top-apps";
import { WeekStrip } from "@/components/week-strip";
import { UsageChart } from "@/components/usage-chart";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/segmented";
import { VoiceBars } from "@/components/voice-bars";
import { Mode, useSettings } from "@/hooks/use-settings";
import { useShortcuts } from "@/hooks/use-shortcuts";
import { type Totals, type UsageDay, type UsageSummary, useUsage } from "@/hooks/use-usage";
import { useWidth } from "@/hooks/use-width";
import { bestDay, isNew, weeksSince } from "@/lib/activity";
import { cost, count, dateLabel, noValue, savedLabel, shortDuration } from "@/lib/format";
import { chartOf, type Period, periodChange, savedOn, typingSpeed } from "@/lib/usage-chart";

const periods: [Period, string][] = [
  ["today", "Today"],
  ["week", "7 days"],
  ["month", "30 days"],
  ["allTime", "All time"],
];

/** What the totals of each period cover, for screen readers. */
const periodNames: Record<Period, string> = {
  today: "Today",
  week: "Last 7 days",
  month: "Last 30 days",
  allTime: "All time",
};

/** The days each period compares with the same number of days before. */
const compared: Partial<Record<Period, number>> = { week: 7, month: 30 };

/** When the first dictation was, if the year has it: a year that starts with words may not. */
function sinceLabel(year: UsageDay[]): string {
  const first = year.findIndex((d) => d.words > 0);
  return first > 0 ? `Since ${dateLabel(year[first]?.date ?? "")}` : "";
}

type ChangeProps = { period: Period; days: UsageDay[]; year: UsageDay[] };

/**
 * Under the time saved: how it compares with the days before, or since when
 * there's any where nothing came before. The line is there in every period, so nothing moves.
 */
function Change({ period, days, year }: ChangeProps) {
  const n = compared[period];
  const seconds = n === undefined ? undefined : periodChange(days, n);
  let text: ReactNode;
  if (period === "today") {
    // Yesterday's whole day: what it saved is known, by the hour it isn't.
    const yesterday = days.length >= 2 ? savedOn(days.at(-2)) : undefined;
    text =
      yesterday === undefined
        ? "So far today"
        : `So far today · Yesterday: ${yesterday < 1 ? noValue : savedLabel(yesterday)}`;
  } else if (n === undefined) text = sinceLabel(year);
  else if (seconds === undefined) text = sinceLabel(year);
  else if (Math.abs(seconds) < 60) text = `About the same as the ${String(n)} days before`;
  else {
    const more = seconds > 0;
    text = (
      <>
        <span aria-hidden="true">{more ? "↑" : "↓"}</span> {shortDuration(Math.abs(seconds))}{" "}
        {more ? "more" : "less"} than the {n} days before
      </>
    );
  }
  return <dd className="mt-0.5 h-5 text-sm text-pencil">{text}</dd>;
}

/** A wide card and a narrow one next to it. */
const columns =
  "grid gap-x-4 @2xl:grid-cols-[minmax(0,1fr)_15.5rem] @4xl:grid-cols-[minmax(0,1fr)_20rem]";

/**
 * The time saved over the words per day as a chart, the period's totals in
 * tiles, the year as a calendar, and the apps the words went into.
 */
export function UsagePage() {
  const { summary, error, retry } = useUsage();
  const { settings } = useSettings();
  const [period, setPeriod] = useState<Period>("week");
  const totals = summary?.[period];
  const started = summary !== undefined && summary.allTime.dictations > 0;
  return (
    <Tabs
      value={period}
      onValueChange={(value) => {
        const picked = periods.find(([key]) => key === value);
        if (picked) setPeriod(picked[0]);
      }}
    >
      <Page
        title="Usage"
        intro="What you’ve dictated, counted on this computer only"
        tools={
          started && (
            <TabsList aria-label="Period">
              {periods.map(([key, name]) => (
                <TabsTrigger key={key} value={key}>
                  {name}
                </TabsTrigger>
              ))}
            </TabsList>
          )
        }
      >
        {error !== undefined && <LoadError message={error} onRetry={retry} />}
        {summary !== undefined && !started && <NothingYet />}
        {started && totals !== undefined && (
          <>
            <TabsContent value={period}>
              <section aria-label={periodNames[period]} className={`${columns} gap-y-4`}>
                <Stage className="px-5 pt-4 pb-4">
                  <h2 className="sr-only">{periodNames[period]}</h2>
                  <dl className="mb-4">
                    <dt className={groupLabel}>Time saved compared with typing</dt>
                    <dd className="mt-1 text-hero type-display">
                      {totals.savedSeconds < 1 ? noValue : savedLabel(totals.savedSeconds)}
                    </dd>
                    <Change period={period} days={summary.days ?? []} year={summary.year ?? []} />
                  </dl>
                  <UsageChart
                    key={period}
                    chart={chartOf(
                      period,
                      summary.days ?? [],
                      summary.todayByHour ?? [],
                      summary.year ?? [],
                    )}
                  />
                </Stage>
                <Figures totals={totals} local={settings.mode === Mode.ModeLocal} />
              </section>
            </TabsContent>
            {isNew(summary.year ?? []) ? (
              // The first weeks: where the words went, and this week instead of months of empty days.
              <div className={columns}>
                <TopApps apps={summary.apps ?? []} days={settings.historyRetentionDays} />
                <FirstWeeks summary={summary} />
              </div>
            ) : (
              <>
                <Activity summary={summary} />
                <TopApps apps={summary.apps ?? []} days={settings.historyRetentionDays} />
              </>
            )}
            <p className="mt-5 text-sm text-pencil">
              Cost uses {dateLabel(summary.pricesUpdated)} prices. Time saved assumes typing at 40
              wpm.
            </p>
          </>
        )}
      </Page>
    </Tabs>
  );
}

/** Before the first dictation: what will be here, and how to start. */
function NothingYet() {
  const { pushToTalk } = useShortcuts();
  return (
    <EmptyState
      icon={ChartBarIcon}
      title="Your first dictation starts here"
      text="The time you save, your words day by day, your streak, and the apps you dictate into."
    >
      <div className="grid justify-items-center gap-4 text-center">
        <VoiceBars className="h-12 gap-1.5 text-voice [&>span]:w-1.5" />
        <p className="font-medium">
          {pushToTalk === "" ? (
            "Add a shortcut in Settings to start"
          ) : (
            <>
              Hold <Keys shortcut={pushToTalk} size="md" className="mx-1" /> in any app and talk
            </>
          )}
        </p>
      </div>
    </EmptyState>
  );
}

/** A printed page, in words. */
const pageWords = 250;

/** The period's totals, each on a line with what puts it in proportion. */
function Figures({ totals, local }: { totals: Totals; local: boolean }) {
  const { words, dictations, wordsPerMinute, costUsd } = totals;
  const pages = Math.round(words / pageWords);
  const faster = wordsPerMinute / typingSpeed;
  return (
    <dl className={`${card} grid divide-y divide-rule px-5 py-1 *:py-2.5`}>
      <Figure
        icon={TextAaIcon}
        name="Words"
        note={pages > 0 ? `About ${count(pages, "page")}` : "Less than a page"}
      >
        {words.toLocaleString()}
      </Figure>
      <Figure
        icon={GaugeIcon}
        name="Speed"
        note={faster >= 1.1 ? `${faster.toFixed(1)}× typing` : "Words per minute"}
      >
        {wordsPerMinute === 0 ? (
          noValue
        ) : (
          <>
            {wordsPerMinute} <span className="text-base text-pencil">wpm</span>
          </>
        )}
      </Figure>
      <Figure
        icon={MicrophoneIcon}
        name="Dictations"
        note={dictations > 0 ? `${count(Math.round(words / dictations), "word")} each` : "None yet"}
      >
        {dictations.toLocaleString()}
      </Figure>
      <Figure
        icon={CoinsIcon}
        name="Estimated cost"
        note={local && costUsd === 0 ? "On this computer" : "Paid to your provider"}
      >
        {cost(costUsd)}
      </Figure>
    </dl>
  );
}

/** The last seven days with the streak, while there isn't a month of them yet. */
function FirstWeeks({ summary }: { summary: UsageSummary }) {
  const days = summary.year ?? [];
  const best = bestDay(days);
  return (
    <section
      aria-label="Day by day"
      className={`${card} mt-4 flex flex-col gap-4 px-5 pt-4 pb-4.5`}
    >
      <StreakLine streak={summary.streak} className="text-heading" />
      <WeekStrip days={days} className="my-auto" />
      {best !== undefined && summary.streak.activeDays > 1 && (
        <p className="text-sm text-pencil">
          Best day: {count(best.words, "word")} on {dateLabel(best.date)}
        </p>
      )}
    </section>
  );
}

/**
 * A year of weeks and this one; half of that where a year's days would be too
 * small. It starts with the first dictation, but isn't shorter than 32 weeks.
 * In the first four months it's the last 18 weeks, next to the records, so it
 * isn't a wide field of days before Voocl was there.
 */
const yearWeeks = { all: 53, least: 32, half: 26, minWidth: 560, first: 18 };

/** The days since the first dictation, up to a year, as a calendar, with the streaks and the best day. */
function Activity({ summary }: { summary: UsageSummary }) {
  const days = summary.year ?? [];
  const best = bestDay(days);
  const since = weeksSince(days);
  const young = since < yearWeeks.first;
  const { current, longest, activeDays } = summary.streak;
  const [ref, width] = useWidth<HTMLDivElement>();
  const half = width !== undefined && width < yearWeeks.minWidth;
  let weeks = Math.min(yearWeeks.all, Math.max(yearWeeks.least, since));
  if (young) weeks = yearWeeks.first;
  else if (half) weeks = yearWeeks.half;
  return (
    <section aria-label="Day by day" className={`${card} mt-4 px-5 pt-4 pb-4.5`}>
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-heading font-semibold">Day by day</h2>
          <p className="text-md text-pencil">
            {best === undefined
              ? "Every day you dictate fills in a stroke"
              : count(
                  days.reduce((sum, d) => sum + d.words, 0),
                  "word",
                )}
          </p>
        </div>
        <ActivityLegend />
      </div>
      <div
        className={
          young ? "mt-3 grid items-center gap-x-10 gap-y-5 @2xl:grid-cols-[1.35fr_1fr]" : "mt-3"
        }
      >
        <div ref={ref}>
          <ActivityCalendar days={days} weeks={weeks} />
        </div>
        <dl
          className={`grid grid-cols-2 border-rule ${
            young
              ? "gap-x-6 gap-y-7 @max-2xl:border-t @max-2xl:pt-4"
              : "mt-4 gap-x-6 gap-y-3 border-t pt-4 @2xl:grid-cols-[1fr_1fr_1fr_auto] @4xl:grid-cols-4 @4xl:gap-x-10"
          }`}
        >
          <Record icon={FireIcon} on={current > 0} flame name="Current streak">
            {count(current, "day")}
          </Record>
          <Record icon={TrophyIcon} on={longest > 0} name="Longest streak">
            {count(longest, "day")}
          </Record>
          <Record icon={CalendarCheckIcon} on={activeDays > 0} name="Active days">
            {activeDays.toLocaleString()}
          </Record>
          <Record icon={StarIcon} on={best !== undefined} name="Best day">
            {best === undefined ? (
              noValue
            ) : (
              <span className="whitespace-nowrap">{count(best.words, "word")}</span>
            )}
            {best !== undefined && (
              <>
                {" "}
                <span className="font-normal whitespace-nowrap text-pencil">
                  on {dateLabel(best.date)}
                </span>
              </>
            )}
          </Record>
        </dl>
      </div>
    </section>
  );
}

type RecordProps = {
  icon: Icon;
  /** Whether there's anything yet; without, the icon is gray. */
  on: boolean;
  flame?: boolean;
  name: string;
  children: ReactNode;
};

function Record({ icon: Icon, on, flame = false, name, children }: RecordProps) {
  const color = !on ? "text-control" : flame ? "text-flame" : "text-pencil";
  return (
    <div className="flex min-w-0 items-start gap-2.5">
      <Icon
        className={`mt-0.5 size-5 shrink-0 ${color}`}
        weight={flame ? "fill" : "duotone"}
        aria-hidden="true"
      />
      <div className="min-w-0">
        <dt className="text-sm text-pencil">{name}</dt>
        <dd className="font-semibold">{children}</dd>
      </div>
    </div>
  );
}
