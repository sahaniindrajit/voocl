import { ArrowRightIcon, MagnifyingGlassIcon } from "@phosphor-icons/react";
import { useDeferredValue, useState } from "react";
import { Link } from "wouter";
import { ActivityCalendar } from "@/components/activity-calendar";
import { DictationEntry } from "@/components/dictation-entry";
import { HomeEmpty, NextSteps } from "@/components/home-empty";
import { HomeStats } from "@/components/home-stats";
import { KeyBanner } from "@/components/key-banner";
import { LoadError } from "@/components/load-error";
import { card, groupLabel, Page } from "@/components/page";
import { StreakLine } from "@/components/streak";
import { TodayCard } from "@/components/today-card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { type Dictation, useHistory } from "@/hooks/use-history";
import { useMissingKey } from "@/hooks/use-missing-key";
import { useModelWait } from "@/hooks/use-model-wait";
import { useNow } from "@/hooks/use-now";
import { type UsageSummary, useUsage } from "@/hooks/use-usage";
import { dayLabel, lastDictation } from "@/lib/format";

/** The home page: what was dictated today, a few numbers, and the history. */
export function HistoryPage() {
  const [search, setSearch] = useState("");
  const history = useHistory(useDeferredValue(search.trim()));
  const { summary } = useUsage();
  const searching = search.trim() !== "";
  const empty = history.entries?.length === 0 && !searching;
  const now = useNow();
  const missingKey = useMissingKey();
  const modelWait = useModelWait();
  const firstRun = summary !== undefined && summary.allTime.dictations === 0;
  const numbers = firstRun ? undefined : summary;
  // The newest entry, unless a search filters the list.
  const last = searching ? undefined : history.entries?.[0]?.createdAt;

  let title = greeting(new Date(now).getHours());
  let intro = "\u00a0"; // until the history is known, so nothing moves
  // Only those who skipped the setup's try-it see this: that dictation is in the history.
  if (firstRun) {
    title = "You’re set up";
    intro = "Try your first dictation here, or in any app";
  } else if (last !== undefined) intro = lastDictation(last, now);
  else if (empty) intro = "No dictations in your history";
  // Nothing dictated yet and no key: the one thing left is the key, which the banner asks for,
  // so the line under the title doesn't say it again. Without the speech model, the page
  // says it's on its way, or what's left, and the box under it gets it.
  if (firstRun || empty) {
    if (missingKey !== undefined) title = "One step left";
    else if (modelWait?.state === "downloading") {
      title = "Almost ready";
      intro = "The speech model is downloading";
    } else if (modelWait !== undefined) {
      title = "One step left";
      intro = "Get the speech model to start dictating";
    }
  }
  // The ways to Dictionary and Snippets stay under the history for the first ten dictations.
  const nextSteps =
    !empty && !searching && summary !== undefined && summary.allTime.dictations < 10;

  return (
    <Page title={title} intro={intro}>
      <KeyBanner />
      <div className="grid grid-cols-[minmax(0,1fr)_15.5rem] items-start gap-5 @4xl:grid-cols-[minmax(0,1fr)_19rem]">
        {/* The totals outlive the history, so they stay after it's cleared. */}
        {numbers !== undefined && (
          <>
            <div className="self-stretch *:h-full">
              <TodayCard
                today={numbers.today}
                hours={numbers.todayByHour ?? []}
                now={new Date(now)}
              />
            </div>
            <HomeStats week={numbers.week} className="self-stretch" />
          </>
        )}
        <div className={`col-span-2 min-w-0 ${numbers === undefined ? "" : "@4xl:col-span-1"}`}>
          {empty ? (
            <HomeEmpty />
          ) : (
            <>
              <div className="mt-3 mb-3 flex min-h-8 items-center justify-between gap-4">
                <h2 className="text-heading font-semibold tracking-[-0.012em]">History</h2>
                <SearchField value={search} onChange={setSearch} />
              </div>
              <Feed history={history} search={searching ? search.trim() : ""} now={now} />
            </>
          )}
          {nextSteps && <NextSteps className="mt-9" />}
        </div>
        {numbers !== undefined && (
          <ActivityCard
            summary={numbers}
            className={`hidden @4xl:block ${empty ? "" : "@4xl:mt-3"}`}
          />
        )}
      </div>
    </Page>
  );
}

function SearchField({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return (
    <div className="relative w-60">
      <MagnifyingGlassIcon
        className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-pencil"
        weight="bold"
        aria-hidden="true"
      />
      <Input
        type="search"
        aria-label="Search history"
        placeholder="Search"
        className="border-transparent bg-ink/[0.055] pl-8 hover:border-transparent focus:bg-paper dark:bg-white/[0.06]"
        value={value}
        onChange={(e) => {
          onChange(e.target.value);
        }}
      />
    </div>
  );
}

type FeedProps = {
  history: ReturnType<typeof useHistory>;
  /** What the list is searched for, if anything. */
  search: string;
  now: number;
};

/** The dictations by day, each day a sheet of its own. */
function Feed({ history, search, now }: FeedProps) {
  return (
    <>
      {history.error !== undefined && <LoadError message={history.error} />}
      {history.entries?.length === 0 && search !== "" && (
        <div className="grid place-items-center gap-2 rounded-lg border border-dashed border-line px-5 py-12 text-center text-pencil">
          <MagnifyingGlassIcon className="size-7 text-control" aria-hidden="true" />
          <p>No dictation contains “{search}”.</p>
        </div>
      )}
      {byDay(history.entries ?? [], now).map(({ day, entries }) => (
        <section key={day} aria-label={day} className="not-first:mt-6">
          <h3 className={`mb-2 ${groupLabel}`}>{day}</h3>
          <div className={card}>
            {entries.map((entry) => (
              <DictationEntry key={entry.id} entry={entry} />
            ))}
          </div>
        </section>
      ))}
      {history.hasOlder && (
        <Button variant="outline" className="mt-6" onClick={history.showOlder}>
          Show older
        </Button>
      )}
    </>
  );
}

/** How many weeks the calendar next to the history shows. */
const recentWeeks = 18;

/** Next to the history, where there's room: the streak over the last weeks. Usage has the year. */
function ActivityCard({ summary, className }: { summary: UsageSummary; className: string }) {
  return (
    <section aria-label="Activity" className={className}>
      <div className={`${card} px-5 pt-4 pb-4.5`}>
        <div className="mb-3.5 flex items-center justify-between">
          <StreakLine streak={summary.streak} />
          <Link
            href="/usage"
            className="flex items-center gap-1 text-sm font-medium text-link underline-offset-4 hover:underline"
          >
            Usage
            <ArrowRightIcon className="size-3.5" weight="bold" aria-hidden="true" />
          </Link>
        </div>
        <ActivityCalendar days={summary.year ?? []} weeks={recentWeeks} compact />
      </div>
    </section>
  );
}

function greeting(hour: number): string {
  if (hour < 5 || hour >= 18) return "Good evening";
  if (hour < 12) return "Good morning";
  return "Good afternoon";
}

type Day = { day: string; entries: Dictation[] };

/** Groups entries, which are sorted by time, by day. */
function byDay(entries: Dictation[], now: number): Day[] {
  const days: Day[] = [];
  for (const entry of entries) {
    const day = dayLabel(entry.createdAt, now);
    const last = days.at(-1);
    if (last?.day === day) last.entries.push(entry);
    else days.push({ day, entries: [entry] });
  }
  return days;
}
