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
import { card, groupLabel, Page } from "@/components/page";
import { TopApps } from "@/components/top-apps";
import { UsageChart } from "@/components/usage-chart";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/segmented";
import { VoiceBars } from "@/components/voice-bars";
import { Mode, useSettings } from "@/hooks/use-settings";
import { useShortcuts } from "@/hooks/use-shortcuts";
import { type Totals, type UsageDay, type UsageSummary, useUsage } from "@/hooks/use-usage";
import { useWidth } from "@/hooks/use-width";
import { bestDay } from "@/lib/activity";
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

/**
 * Under the time saved: how it compares with the days before, when there's
 * enough history. The line is there in every period, so nothing moves.
 */
function Change({ period, days }: { period: Period; days: UsageDay[] }) {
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
  } else if (n === undefined) text = sinceLabel(days);
  else if (seconds === undefined) text = "Not enough history to compare";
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
  return <dd className="mt-0.5 h-5 text-sm text-pencil tabular-nums">{text}</dd>;
}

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
              <section
                aria-label={periodNames[period]}
                className="grid gap-4 @2xl:grid-cols-[minmax(0,1fr)_15.5rem] @4xl:grid-cols-[minmax(0,1fr)_19rem] @min-[72rem]:grid-cols-[minmax(0,1fr)_21.25rem]"
              >
                <div className="min-w-0 rounded-lg border border-transparent bg-stage">
                  <div data-theme="dark" data-stage="" className="h-full px-5 pt-4 pb-4 text-ink">
                    <h2 className="sr-only">{periodNames[period]}</h2>
                    <dl className="mb-4">
                      <dt className={groupLabel}>Time saved compared with typing</dt>
                      <dd className="mt-1 type-display text-hero tabular-nums">
                        {totals.savedSeconds < 1 ? noValue : savedLabel(totals.savedSeconds)}
                      </dd>
                      <Change
                        period={period}
                        days={(period === "allTime" ? summary.year : summary.days) ?? []}
                      />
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
                  </div>
                </div>
                <Figures totals={totals} local={settings.mode === Mode.ModeLocal} />
              </section>
            </TabsContent>
            <Activity summary={summary} />
            <TopApps apps={summary.apps ?? []} days={settings.historyRetentionDays} />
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
      title="Your first dictation starts this page"
      text="The time you save, your words day by day, your streak, and the apps you dictate into."
    >
      <div className="grid justify-items-center gap-4 text-center">
        <VoiceBars className="h-12 gap-1.5 [&>span]:w-1.5" />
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
    <dl className={`${card} grid divide-y divide-rule px-5 py-1`}>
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

/** A year of weeks and this one, and half of that where a year's days would be too small. */
const yearWeeks = { all: 53, half: 26, minWidth: 560 };

/** The year as a calendar, with the streaks and the best day over it. */
function Activity({ summary }: { summary: UsageSummary }) {
  const days = summary.year ?? [];
  const best = bestDay(days);
  const { current, longest, activeDays } = summary.streak;
  const [ref, width] = useWidth<HTMLDivElement>();
  const half = width !== undefined && width < yearWeeks.minWidth;
  return (
    <section aria-label="Your year" className={`${card} mt-6 px-5 pt-4 pb-4.5`}>
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-heading font-semibold tracking-[-0.012em]">Your year</h2>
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
      <div ref={ref} className="mt-3">
        <ActivityCalendar days={days} weeks={half ? yearWeeks.half : yearWeeks.all} />
      </div>
      <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-3 border-t border-rule pt-4 @2xl:grid-cols-[1fr_1fr_1fr_auto] @4xl:grid-cols-4 @4xl:gap-x-10">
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
  const color = !on ? "text-control" : flame ? "text-flame" : "text-leaf";
  return (
    <div className="flex min-w-0 items-start gap-2.5">
      <Icon
        className={`mt-0.5 size-5 shrink-0 ${color}`}
        weight={flame ? "fill" : "duotone"}
        aria-hidden="true"
      />
      <div className="min-w-0">
        <dt className="text-sm text-pencil">{name}</dt>
        <dd className="font-semibold tabular-nums">{children}</dd>
      </div>
    </div>
  );
}
