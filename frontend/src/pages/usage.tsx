import {
  CalendarCheckIcon,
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
import { LoadError } from "@/components/load-error";
import { card, Page } from "@/components/page";
import { StatTile } from "@/components/stat-tile";
import { TopApps } from "@/components/top-apps";
import { UsageChart } from "@/components/usage-chart";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/segmented";
import { Mode, useSettings } from "@/hooks/use-settings";
import { type Totals, type UsageDay, type UsageSummary, useUsage } from "@/hooks/use-usage";
import { bestDay } from "@/lib/activity";
import { cost, count, dateLabel, savedLabel, shortDuration } from "@/lib/format";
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
        : `So far today · Yesterday: ${yesterday < 1 ? "–" : savedLabel(yesterday)}`;
  } else if (n === undefined) text = "";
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
  const { summary, error } = useUsage();
  const { settings } = useSettings();
  const [period, setPeriod] = useState<Period>("week");
  const totals = summary?.[period];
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
          <TabsList aria-label="Period">
            {periods.map(([key, name]) => (
              <TabsTrigger key={key} value={key}>
                {name}
              </TabsTrigger>
            ))}
          </TabsList>
        }
      >
        {error !== undefined && <LoadError message={error} />}
        {summary !== undefined && totals !== undefined && (
          <>
            <TabsContent value={period} className="rounded-lg">
              <section
                aria-label={periodNames[period]}
                className="grid gap-4 @4xl:grid-cols-[minmax(0,1fr)_20rem]"
              >
                <div className={`${card} px-6 pt-5 pb-5`}>
                  <dl className="mb-6">
                    <dt className="text-sm font-medium text-pencil">
                      Time saved compared with typing
                    </dt>
                    <dd className="mt-1.5 type-display text-hero tabular-nums">
                      {totals.savedSeconds < 1 ? "–" : savedLabel(totals.savedSeconds)}
                    </dd>
                    <Change period={period} days={summary.days ?? []} />
                  </dl>
                  <UsageChart
                    key={period}
                    chart={chartOf(period, summary.days ?? [], summary.todayByHour ?? [])}
                  />
                </div>
                <TopApps
                  apps={summary.apps ?? []}
                  days={settings.historyRetentionDays}
                  className="order-last @4xl:order-none"
                />
                <Tiles totals={totals} local={settings.mode === Mode.ModeLocal} />
              </section>
            </TabsContent>
            <Activity summary={summary} />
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

/** A printed page, in words. */
const pageWords = 250;

/** The period's totals, each with what puts it in proportion. */
function Tiles({ totals, local }: { totals: Totals; local: boolean }) {
  const { words, dictations, wordsPerMinute, costUsd } = totals;
  const pages = Math.round(words / pageWords);
  const faster = wordsPerMinute / typingSpeed;
  return (
    <dl className="grid grid-cols-4 gap-4 @4xl:col-span-2">
      <StatTile
        icon={TextAaIcon}
        name="Words"
        note={pages > 0 ? `About ${count(pages, "page")}` : undefined}
      >
        {words.toLocaleString()}
      </StatTile>
      <StatTile
        icon={GaugeIcon}
        name="Speed"
        note={faster >= 1.1 ? `${faster.toFixed(1)}× typing` : "words per minute"}
      >
        {wordsPerMinute === 0 ? (
          "–"
        ) : (
          <>
            {wordsPerMinute} <span className="text-heading text-pencil">wpm</span>
          </>
        )}
      </StatTile>
      <StatTile
        icon={MicrophoneIcon}
        name="Dictations"
        note={dictations > 0 ? `${count(Math.round(words / dictations), "word")} each` : undefined}
      >
        {dictations.toLocaleString()}
      </StatTile>
      <StatTile
        icon={CoinsIcon}
        name="Estimated cost"
        note={local && costUsd === 0 ? "On this computer" : "Paid to your provider"}
      >
        {cost(costUsd)}
      </StatTile>
    </dl>
  );
}

/** A year of weeks, and this one. */
const yearWeeks = 53;

/** The year as a calendar, with the streaks and the best day over it. */
function Activity({ summary }: { summary: UsageSummary }) {
  const days = summary.year ?? [];
  const best = bestDay(days);
  const { current, longest, activeDays } = summary.streak;
  return (
    <section aria-label="Activity" className={`${card} mt-4 px-6 pt-5 pb-5`}>
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-heading font-semibold tracking-[-0.012em]">Your year</h2>
          <p className="text-md text-pencil">
            {best === undefined
              ? "Every day you dictate fills in a stroke"
              : `${count(
                  days.reduce((sum, d) => sum + d.words, 0),
                  "word",
                )} on ${count(days.filter((d) => d.words > 0).length, "day")}`}
          </p>
        </div>
        <ActivityLegend />
      </div>
      <div className="mt-5">
        <ActivityCalendar days={days} weeks={yearWeeks} />
      </div>
      <dl className="mt-5 grid grid-cols-4 gap-x-6 border-t border-rule pt-4">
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
          {best === undefined ? "–" : count(best.words, "word")}
          {best !== undefined && (
            <span className="font-normal text-pencil"> · {dateLabel(best.date)}</span>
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
      <Icon className={`mt-0.5 size-5 shrink-0 ${color}`} weight="fill" aria-hidden="true" />
      <div className="min-w-0">
        <dt className="text-sm text-pencil">{name}</dt>
        <dd className="font-semibold tabular-nums">{children}</dd>
      </div>
    </div>
  );
}
