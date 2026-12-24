import { type ReactNode, useState } from "react";
import { ActivityCalendar, ActivityLegend } from "@/components/activity-calendar";
import { EmptyState } from "@/components/empty-state";
import { Keys } from "@/components/keys";
import { LoadError } from "@/components/load-error";
import { Page } from "@/components/page";
import { TopApps } from "@/components/top-apps";
import { UsageChart } from "@/components/usage-chart";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/segmented";
import { useSettings } from "@/hooks/use-settings";
import { useShortcuts } from "@/hooks/use-shortcuts";
import { type Totals, type UsageDay, type UsageSummary, useUsage } from "@/hooks/use-usage";
import { useWidth } from "@/hooks/use-width";
import { bestDay, weeksSince } from "@/lib/activity";
import { cost, count, dateLabel, noValue, savedLabel, shortDuration } from "@/lib/format";
import { chartOf, type Period, periodChange, savedOn } from "@/lib/usage-chart";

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
  return <p className="mt-1 h-5 text-md text-pencil">{text}</p>;
}

/**
 * The time saved, the period's totals in a sentence and its words as a chart, then
 * the year as a calendar, and the apps the words went into.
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
              <section aria-label={periodNames[period]}>
                <h2 className="sr-only">{periodNames[period]}</h2>
                <Summary
                  totals={totals}
                  change={
                    <Change
                      period={period}
                      days={(period === "allTime" ? summary.year : summary.days) ?? []}
                    />
                  }
                />
                <UsageChart
                  key={period}
                  chart={chartOf(
                    period,
                    summary.days ?? [],
                    summary.todayByHour ?? [],
                    summary.year ?? [],
                  )}
                />
              </section>
            </TabsContent>
            <Activity summary={summary} />
            <TopApps apps={summary.apps ?? []} days={settings.historyRetentionDays} />
            <p className="mt-10 border-t border-rule pt-4 text-sm text-pencil">
              Cost uses {dateLabel(summary.pricesUpdated)} prices. Time saved assumes typing at 40
              words a minute.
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
      title="Your first dictation starts this page"
      text="The time you save, your words day by day, your streak, and the apps you dictate into."
    >
      <p className="font-medium">
        {pushToTalk === "" ? (
          "Add a shortcut in Settings to start"
        ) : (
          <>
            Hold <Keys shortcut={pushToTalk} size="md" className="mx-1" /> in any app and talk
          </>
        )}
      </p>
    </EmptyState>
  );
}

/** The time saved, large, and what it took in a sentence. */
function Summary({ totals, change }: { totals: Totals; change: ReactNode }) {
  const { words, dictations, wordsPerMinute, costUsd, savedSeconds } = totals;
  return (
    <div className="mb-9">
      <p className="text-2xl type-display tracking-[-0.015em]">
        {savedSeconds < 1 ? "Nothing saved yet" : `${savedLabel(savedSeconds)} saved`}
      </p>
      {change}
      <p className={`mt-4 ${sentence}`}>
        {dictations === 0 ? (
          "No dictations yet."
        ) : (
          <>
            You said {count(words, "word")} in {count(dictations, "dictation")}
            {wordsPerMinute > 0 && <>, at {count(wordsPerMinute, "word")} a minute</>}
            {costUsd > 0 && <>, for about {cost(costUsd)}</>}.
          </>
        )}
      </p>
    </div>
  );
}

/** Numbers told in a sentence. */
const sentence = "max-w-[68ch] text-pretty";

/**
 * A year of weeks and this one; half of that where a year's days would be too
 * small. It starts with the first dictation, but isn't shorter than 32 weeks.
 */
const yearWeeks = { all: 53, least: 32, half: 26, minWidth: 560 };

/** The days since the first dictation, up to a year, as a calendar, with the streaks and the best day in a sentence under it. */
function Activity({ summary }: { summary: UsageSummary }) {
  const days = summary.year ?? [];
  const best = bestDay(days);
  const weeks = Math.min(yearWeeks.all, Math.max(yearWeeks.least, weeksSince(days)));
  const words = days.reduce((sum, d) => sum + d.words, 0);
  const { current, longest, activeDays } = summary.streak;
  const [ref, width] = useWidth<HTMLDivElement>();
  const half = width !== undefined && width < yearWeeks.minWidth;
  return (
    <section aria-label="Day by day" className="mt-11">
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-heading font-semibold">Day by day</h2>
        <ActivityLegend />
      </div>
      <div ref={ref} className="mt-4">
        <ActivityCalendar days={days} weeks={half ? yearWeeks.half : weeks} />
      </div>
      <p className={`mt-4 ${sentence}`}>
        {best === undefined ? (
          "Every day you dictate fills in a stroke."
        ) : (
          <>
            {count(words, "word")} on {count(activeDays, "day")}, the most on {dateLabel(best.date)}{" "}
            with {count(best.words, "word")}. Your streak is {count(current, "day")}, and your
            longest {count(longest, "day")}.
          </>
        )}
      </p>
    </section>
  );
}
