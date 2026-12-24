import {
  CaretRightIcon,
  ClockCounterClockwiseIcon,
  MagnifyingGlassIcon,
  XIcon,
} from "@phosphor-icons/react";
import {
  type ReactNode,
  type RefObject,
  useDeferredValue,
  useEffect,
  useRef,
  useState,
} from "react";
import { Link } from "wouter";
import { DictationEntry } from "@/components/dictation-entry";
import { HomeEmpty, NextSteps, StartIntro, StartTitle } from "@/components/home-empty";
import { LoadError } from "@/components/load-error";
import { groupLabel, Page } from "@/components/page";
import { ProblemBanner } from "@/components/problem-banner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { type Dictation, useHistory } from "@/hooks/use-history";
import { useMissingKey } from "@/hooks/use-missing-key";
import { useModelWait } from "@/hooks/use-model-wait";
import { useNow } from "@/hooks/use-now";
import { type Totals, useUsage } from "@/hooks/use-usage";
import { count, dayLabel, lastDictation, savedLabel } from "@/lib/format";

/** Until this many dictations, Home still shows the ways to the other pages. */
const newUntil = 10;

/** A dictation this new, in milliseconds, has its cuts drawn. */
const justNow = 60_000;

/** From this many seconds saved today, the line under the title says them. */
const worthSaying = 60;

/**
 * The home page is what was said: the last dictation, large, with its copy
 * button, then the ones before it by day. Today's numbers are one line under
 * the title, which leads to Usage.
 */
export function HistoryPage() {
  const [search, setSearch] = useState("");
  const history = useHistory(useDeferredValue(search.trim()));
  const { summary } = useUsage();
  const searching = search.trim() !== "";
  const empty = history.entries?.length === 0 && !searching && history.searched === "";
  const now = useNow();
  const { list, remember } = useScrollToResults(search.trim(), history.searched);
  const missingKey = useMissingKey();
  const modelWait = useModelWait();
  const firstRun = summary !== undefined && summary.allTime.dictations === 0;
  const numbers = firstRun ? undefined : summary;
  // Someone who has dictated for a while and cleared the history needs no introduction.
  const known = summary !== undefined && summary.allTime.dictations >= newUntil;
  // The newest entry; while a search filters the list, the one from before it.
  const newest = history.entries?.[0]?.createdAt;
  const [seen, setSeen] = useState(newest);
  if (history.searched === "" && newest !== seen) setSeen(newest);
  const last = history.searched === "" ? newest : seen;

  let title: ReactNode = "Today";
  let intro: ReactNode = "\u00a0"; // until the history is known, so nothing moves
  if (numbers !== undefined && numbers.today.words > 0) intro = <TodayLine today={numbers.today} />;
  else if (last !== undefined) intro = lastDictation(last, now);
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
    } else if (!known) {
      title = <StartTitle />;
      intro = <StartIntro />;
    }
  }
  // The ways to Dictionary and Snippets stay under the history for the first ten dictations.
  const nextSteps = !empty && !searching && summary !== undefined && !known;

  return (
    <Page
      title={title}
      intro={intro}
      pinned={!empty}
      tools={
        !empty && (
          <SearchField
            value={search}
            onChange={(value) => {
              if (!searching) remember();
              setSearch(value);
            }}
          />
        )
      }
    >
      {/* Before the first dictation the page and its box say what else is missing. */}
      <ProblemBanner keyOnly={firstRun || empty} />
      {empty ? (
        known && missingKey === undefined && modelWait === undefined ? (
          <Cleared />
        ) : (
          <HomeEmpty />
        )
      ) : (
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
      )}
      {nextSteps && <NextSteps className="mt-10" />}
    </Page>
  );
}

/** Today in one line, which leads to the rest on Usage. */
function TodayLine({ today }: { today: Totals }) {
  return (
    <Link
      href="/usage"
      className="group/today -mx-1 inline-flex items-center gap-1 rounded-sm px-1 transition-colors hover:text-ink"
    >
      {count(today.words, "word")}
      {today.savedSeconds >= worthSaying && `, ${savedLabel(today.savedSeconds)} saved`}
      <CaretRightIcon
        className="size-3 transition-transform group-hover/today:translate-x-0.5"
        weight="bold"
        aria-hidden="true"
      />
      <span className="sr-only">See your usage</span>
    </Link>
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
        className="h-9 px-8"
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
          className="absolute top-1.5 right-1.5 size-6 rounded-sm [&_svg]:size-3.5"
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
 * The dictations by day, right on the page. The newest leads, large; the title
 * says "Today" for the first day already. While it's searched, it's at least
 * as tall as the window, so the field over it stays in place.
 */
function Feed({ list, history, search, now, onClear }: FeedProps) {
  const entries = history.entries ?? [];
  const settled = search !== "" && history.searched === search;
  return (
    <div ref={list} className={`scroll-mt-28 ${search === "" ? "" : "min-h-dvh"}`}>
      <p role="status" className="sr-only">
        {settled &&
          (history.entries?.length === 0
            ? `No dictation or app with “${search}”`
            : `${found(history)} found`)}
      </p>
      {history.error !== undefined && <LoadError message={history.error} onRetry={history.retry} />}
      {history.entries?.length === 0 && search !== "" && (
        <div className="grid place-items-center gap-2 px-5 py-16 text-center text-pencil">
          <MagnifyingGlassIcon className="size-7 text-control" aria-hidden="true" />
          <p aria-hidden="true">No dictation or app with “{search}”</p>
          <Button variant="secondary" className="mt-1" onClick={onClear}>
            Clear search
          </Button>
        </div>
      )}
      {entries.length > 0 && search !== "" && (
        <p aria-hidden="true" className={`mb-1 ${groupLabel}`}>
          {settled ? found(history) : "\u00a0"}
        </p>
      )}
      {byDay(entries, now).map(({ day, entries }) => (
        <section key={day} aria-label={day} className="[section+&]:mt-8">
          {(search !== "" || day !== "Today") && (
            <h2 className="mb-1 text-heading font-semibold">{day}</h2>
          )}
          {entries.map((entry) => (
            <DictationEntry
              key={entry.id}
              entry={entry}
              newest={search === "" && entry === history.entries?.[0]}
              fresh={now - new Date(entry.createdAt).getTime() < justNow}
              search={search}
            />
          ))}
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
    <div className="grid place-items-center gap-2 px-5 py-16 text-center">
      <ClockCounterClockwiseIcon className="size-7 text-control" aria-hidden="true" />
      <p className="font-medium">Your history is empty</p>
      <p className="text-md text-pencil">New dictations appear here</p>
    </div>
  );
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
