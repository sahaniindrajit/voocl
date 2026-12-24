import {
  ArrowRightIcon,
  ClockCounterClockwiseIcon,
  MagnifyingGlassIcon,
  XIcon,
} from "@phosphor-icons/react";
import { cn } from "cn";
import { type RefObject, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "wouter";
import { ActivityCalendar, ActivityLegend } from "@/components/activity-calendar";
import { DictationEntry } from "@/components/dictation-entry";
import { HomeEmpty, NextSteps } from "@/components/home-empty";
import { HomeStats } from "@/components/home-stats";
import { LoadError } from "@/components/load-error";
import { card, groupLabel, Page } from "@/components/page";
import { ProblemBanner } from "@/components/problem-banner";
import { StreakLine } from "@/components/streak";
import { AppsCard } from "@/components/top-apps";
import { TodayCard } from "@/components/today-card";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tooltip } from "@/components/ui/tooltip";
import { type Dictation, useHistory } from "@/hooks/use-history";
import { useMissingKey } from "@/hooks/use-missing-key";
import { useModelWait } from "@/hooks/use-model-wait";
import { useNow } from "@/hooks/use-now";
import { Mode, Style, useSettings } from "@/hooks/use-settings";
import { type UsageSummary, useUsage } from "@/hooks/use-usage";
import { type Cell, cellShortName } from "@/lib/activity";
import { count, dayLabel, lastDictation, savedFigure } from "@/lib/format";
import { withCuts } from "@/lib/strike";

/** Until this many dictations, Home still shows the ways to the other pages. */
const newUntil = 10;

/** From this many seconds saved today, they're the title in place of a greeting. */
const worthSaying = 5 * 60;

/** The home page: what was dictated today, a few numbers, and the history. */
export function HistoryPage() {
  const [search, setSearch] = useState("");
  const history = useHistory(useDeferredValue(search.trim()));
  const { summary } = useUsage();
  const { settings } = useSettings();
  const searching = search.trim() !== "";
  const empty = history.entries?.length === 0 && !searching && history.searched === "";
  const now = useNow();
  const { list, remember } = useScrollToResults(search.trim(), history.searched);
  const missingKey = useMissingKey();
  const modelWait = useModelWait();
  const firstRun = summary !== undefined && summary.allTime.dictations === 0;
  const numbers = firstRun ? undefined : summary;
  // The newest entry; while a search filters the list, the one from before it.
  const newest = history.entries?.[0]?.createdAt;
  const [seen, setSeen] = useState(newest);
  if (history.searched === "" && newest !== seen) setSeen(newest);
  const last = history.searched === "" ? newest : seen;

  const savedToday = numbers?.today.savedSeconds ?? 0;
  const savedInTitle = savedToday >= worthSaying;
  let title = savedInTitle
    ? `${savedFigure(savedToday)} saved today`
    : greeting(new Date(now).getHours());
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
    if (missingKey !== undefined) {
      title = "One step left";
      if (firstRun) intro = "Add your key, then try your first dictation, here or in any app";
    } else if (modelWait?.state === "downloading") {
      title = "Almost ready";
      intro = "The speech model is downloading";
    } else if (modelWait !== undefined) {
      title = "One step left";
      intro = "Get the speech model to start dictating";
    }
  }
  // Someone who has dictated for a while and cleared the history needs no introduction.
  const known = summary !== undefined && summary.allTime.dictations >= newUntil;
  // The ways to Dictionary and Snippets stay under the history for the first ten dictations.
  const nextSteps = !empty && !searching && summary !== undefined && !known;

  return (
    <Page title={title} intro={intro} dense>
      {/* Before the first dictation the page and its box say what else is missing. */}
      <ProblemBanner keyOnly={firstRun || empty} />
      {/* The totals outlive the history, so they stay after it's cleared. */}
      {numbers !== undefined && (
        <div className={`${columns} mb-3`}>
          <TodayCard
            today={numbers.today}
            hours={numbers.todayByHour ?? []}
            now={new Date(now)}
            savedInTitle={savedInTitle}
          />
          <ActivityCard summary={numbers} />
        </div>
      )}
      <div className={numbers === undefined ? "" : columns}>
        <div
          className={`min-w-0 ${numbers === undefined ? "" : "@2xl:col-span-2 @4xl:col-span-1"}`}
        >
          {empty ? (
            <div className={numbers === undefined ? "" : "mt-1"}>
              {known && missingKey === undefined && modelWait === undefined ? (
                <Cleared />
              ) : (
                <HomeEmpty />
              )}
            </div>
          ) : (
            <>
              {/* Stays at the top, so the search is there from anywhere in the list. */}
              <div className="sticky top-0 z-10 -mx-1 flex items-center justify-between gap-4 bg-page px-1 pt-2.5 pb-2">
                <div className="flex min-w-0 items-baseline gap-2.5">
                  <h2 className="text-heading font-semibold tracking-[-0.012em]">History</h2>
                  {searching &&
                    history.searched === search.trim() &&
                    history.entries?.length !== 0 && (
                      <p aria-hidden="true" className="truncate text-sm text-pencil tabular-nums">
                        {found(history)}
                      </p>
                    )}
                </div>
                <SearchField
                  value={search}
                  onChange={(value) => {
                    if (!searching) remember();
                    setSearch(value);
                  }}
                />
              </div>
              <Feed
                list={list}
                onClear={() => {
                  setSearch("");
                  document.querySelector<HTMLElement>("main input[type=search]")?.focus();
                }}
                history={history}
                search={searching ? search.trim() : ""}
                now={now}
              />
            </>
          )}
          {nextSteps && <NextSteps className="mt-9" />}
        </div>
        {numbers !== undefined && (
          <div className="hidden @4xl:block">
            <div className="sticky top-2.5 mt-1 space-y-4">
              <HomeStats week={numbers.week} local={settings.mode === Mode.ModeLocal} />
              <AppsCard apps={numbers.apps ?? []} days={settings.historyRetentionDays} />
            </div>
          </div>
        )}
      </div>
    </Page>
  );
}

/** Searches the history. Ctrl+F, or Cmd+F on a Mac, goes to it; Esc empties it. */
function SearchField({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== "f" || !(e.ctrlKey || e.metaKey) || e.altKey) return;
      e.preventDefault();
      ref.current?.focus();
      ref.current?.select();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
    };
  }, []);
  return (
    <div className="relative w-60 min-w-0">
      <MagnifyingGlassIcon
        className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-pencil"
        weight="bold"
        aria-hidden="true"
      />
      <Input
        ref={ref}
        type="search"
        aria-label="Search history"
        placeholder="Search text or app"
        className="border-transparent bg-fill-soft px-8 hover:border-transparent focus:bg-paper"
        value={value}
        onChange={(e) => {
          onChange(e.target.value);
        }}
        onKeyDown={(e) => {
          if (e.key === "Escape") onChange("");
        }}
      />
      {value !== "" && (
        <Button
          variant="icon"
          aria-label="Clear the search"
          className="absolute top-1 right-1 size-6 rounded-sm [&_svg]:size-3.5"
          onClick={() => {
            onChange("");
            ref.current?.focus();
          }}
        >
          <XIcon weight="bold" />
        </Button>
      )}
    </div>
  );
}

type FeedProps = {
  /** Empties the search. */
  onClear: () => void;
  list: RefObject<HTMLDivElement | null>;
  history: ReturnType<typeof useHistory>;
  /** What the list is searched for, if anything. */
  search: string;
  now: number;
};

/**
 * The dictations by day, each day a sheet of its own. While it's searched,
 * it's at least as tall as the window, so the field over it stays in place.
 */
function Feed({ list, history, search, now, onClear }: FeedProps) {
  const struck = useMemo(() => lastCut(history.entries ?? [], now), [history.entries, now]);
  const settled = search !== "" && history.searched === search;
  return (
    <div ref={list} className={`scroll-mt-13 ${search === "" ? "" : "min-h-dvh"}`}>
      <p role="status" className="sr-only">
        {settled &&
          (history.entries?.length === 0
            ? `No dictation or app with “${search}”`
            : `${found(history)} found`)}
      </p>
      {history.error !== undefined && <LoadError message={history.error} onRetry={history.retry} />}
      {history.entries?.length === 0 && search !== "" && (
        <div className="grid place-items-center gap-2 rounded-lg border border-dashed border-line px-5 py-12 text-center text-pencil">
          <MagnifyingGlassIcon className="size-7 text-control" aria-hidden="true" />
          <p aria-hidden="true">No dictation or app with “{search}”</p>
          <Button variant="secondary" className="mt-1" onClick={onClear}>
            Clear search
          </Button>
        </div>
      )}
      {byDay(history.entries ?? [], now).map(({ day, entries }) => (
        <section key={day} aria-label={day} className="[section+&]:mt-6">
          <h3 className={`mb-1.5 ${groupLabel}`}>{day}</h3>
          <div className={card}>
            {entries.map((entry) => (
              <DictationEntry
                key={entry.id}
                entry={entry}
                newest={search === "" && entry === history.entries?.[0]}
                struck={search === "" && entry === struck}
                search={search}
              />
            ))}
          </div>
        </section>
      ))}
      {history.hasOlder && (
        <Button variant="secondary" className="mt-6" onClick={history.showOlder}>
          Show older
        </Button>
      )}
    </div>
  );
}

/** How many dictations a search found. */
const found = ({ entries, hasOlder }: ReturnType<typeof useHistory>) =>
  `${hasOlder ? "More than " : ""}${count(entries?.length ?? 0, "dictation")}`;

/**
 * While the history is searched, the results start at the top of the window,
 * right under the field. Once it isn't, the page goes back to where it was,
 * which remember notes as a search starts, before anything moves.
 */
function useScrollToResults(search: string, searched: string | undefined) {
  const list = useRef<HTMLDivElement>(null);
  const before = useRef<number>(undefined);
  const page = () => list.current?.closest("[data-scroll]") ?? undefined;
  useEffect(() => {
    if (search !== "") {
      list.current?.scrollIntoView({ block: "start" });
      return;
    }
    const top = before.current;
    // Only once the whole list is back, and its long texts are measured, which adds a line to them.
    if (searched !== "" || top === undefined) return;
    before.current = undefined;
    const frame = requestAnimationFrame(() => {
      page()?.scrollTo({ top });
    });
    return () => {
      cancelAnimationFrame(frame);
    };
  }, [search, searched]);
  const remember = () => {
    before.current ??= page()?.scrollTop;
  };
  return { list, remember };
}

/** In place of the list after it was cleared. */
function Cleared() {
  return (
    <div className="grid place-items-center gap-2 rounded-lg border border-dashed border-line px-5 py-12 text-center">
      <ClockCounterClockwiseIcon className="size-7 text-control" aria-hidden="true" />
      <p className="font-medium">Your history is empty</p>
      <p className="text-md text-pencil">New dictations appear here</p>
    </div>
  );
}

/** Today next to the streak where there's room, and under them the history next to the week. */
const columns =
  "grid gap-4 @2xl:grid-cols-[minmax(0,1fr)_15.5rem] @4xl:grid-cols-[minmax(0,1fr)_19rem] @min-[72rem]:grid-cols-[minmax(0,1fr)_21.25rem]";

/** How many weeks the calendar next to the history shows. */
const recentWeeks = 18;

/** Next to today, where there's room: the streak over the last weeks. Usage has the year. */
function ActivityCard({ summary }: { summary: UsageSummary }) {
  const [day, setDay] = useState<Cell>();
  return (
    <section
      aria-label="Activity"
      className={`${card} hidden flex-col justify-between gap-2 px-5 pt-3 pb-3.5 @2xl:flex`}
    >
      <div className="flex items-center justify-between gap-2">
        <StreakLine streak={summary.streak} />
        <Tooltip label="Your year, on Usage">
          <Link
            href="/usage"
            aria-label="Your year, on Usage"
            className={cn(buttonVariants({ variant: "icon" }), "-mr-2 hover:bg-fill")}
          >
            <ArrowRightIcon aria-hidden="true" />
          </Link>
        </Tooltip>
      </div>
      <ActivityCalendar days={summary.year ?? []} weeks={recentWeeks} compact onPoint={setDay} />
      {/* The day pointed at takes the line under the days, so nothing covers them. */}
      <div className="flex min-h-6 flex-wrap items-center justify-between gap-x-1 gap-y-1 text-xs whitespace-nowrap text-pencil">
        {day === undefined ? (
          <>
            <p>
              <span className="@max-4xl:sr-only">Last </span>
              {recentWeeks} weeks
            </p>
            <ActivityLegend />
          </>
        ) : (
          <>
            <p className="font-semibold text-ink tabular-nums">
              {day.words === 0 ? "No words" : count(day.words, "word")}
            </p>
            <p>{cellShortName(day.date)}</p>
          </>
        )}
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

/**
 * The latest dictation that cleanup cut something from, on the last day with
 * any: the one that shows it in its text.
 */
function lastCut(entries: Dictation[], now: number): Dictation | undefined {
  const day = dayLabel(entries[0]?.createdAt ?? now, now);
  return entries.find(
    (e) =>
      dayLabel(e.createdAt, now) === day &&
      e.style !== Style.StyleEdit &&
      withCuts(e.raw, e.text)?.some(({ out }) => out),
  );
}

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
