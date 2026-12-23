import { BookOpenText, Scissors, Search } from "lucide-react";
import { type ReactNode, useDeferredValue, useState } from "react";
import { Link } from "wouter";
import { DictationEntry } from "@/components/dictation-entry";
import { Keys } from "@/components/keys";
import { LoadError } from "@/components/load-error";
import { Page } from "@/components/page";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { type Dictation, useHistory } from "@/hooks/use-history";
import { useSettings } from "@/hooks/use-settings";
import { useShortcuts } from "@/hooks/use-shortcuts";
import { type Totals, useUsage } from "@/hooks/use-usage";
import { count, dayLabel, shortDuration } from "@/lib/format";

/** The home page: what was dictated today, a few numbers, and the history. */
export function HistoryPage() {
  const [search, setSearch] = useState("");
  const history = useHistory(useDeferredValue(search.trim()));
  const { summary } = useUsage();
  const searching = search.trim() !== "";
  const empty = history.entries?.length === 0 && !searching;

  return (
    <Page title={greeting(new Date().getHours())} intro={<Today today={summary?.today} />}>
      <Numbers week={summary?.week} saved={summary?.allTime.savedSeconds} />
      {!empty && (
        <div className="mb-5 flex items-center justify-between gap-6">
          <h2 className="px-1 text-lg font-semibold">History</h2>
          <div className="relative w-60">
            <Search
              className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-pencil"
              aria-hidden="true"
            />
            <Input
              type="search"
              aria-label="Search history"
              placeholder="Search"
              className="pl-8"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
              }}
            />
          </div>
        </div>
      )}
      {history.error !== undefined && <LoadError message={history.error} />}
      {empty && <Empty />}
      {history.entries?.length === 0 && searching && (
        <p className="rounded-lg bg-wash px-5 py-8 text-center text-pencil">
          No dictation contains “{search.trim()}”.
        </p>
      )}
      <div className="space-y-6">
        {byDay(history.entries ?? []).map(({ day, entries }) => (
          <section key={day} aria-label={day}>
            <h3 className="mb-1.5 px-1 text-sm font-semibold text-pencil">{day}</h3>
            <div className="rounded-lg border border-rule">
              {entries.map((entry) => (
                <DictationEntry key={entry.id} entry={entry} />
              ))}
            </div>
          </section>
        ))}
      </div>
      {history.hasOlder && (
        <Button variant="outline" className="mt-6" onClick={history.showOlder}>
          Show older
        </Button>
      )}
    </Page>
  );
}

function greeting(hour: number): string {
  if (hour < 5 || hour >= 18) return "Good evening";
  if (hour < 12) return "Good morning";
  return "Good afternoon";
}

/** Under the greeting: what was dictated today. */
function Today({ today }: { today: Totals | undefined }) {
  if (today === undefined) return "\u00a0";
  if (today.dictations === 0) return "Nothing dictated yet today.";
  return (
    <>
      {count(today.dictations, "dictation")} today · {count(today.words, "word")}
    </>
  );
}

/** This week's words, speed and the typing time saved. */
function Numbers({ week, saved }: { week: Totals | undefined; saved: number | undefined }) {
  const none = week === undefined || week.words === 0;
  const dash = <span className="text-pencil">–</span>;
  return (
    <dl className="mb-10 flex items-end gap-10 rounded-lg bg-leaf/[0.06] px-6 py-5">
      <Figure name="words this week" big>
        {none ? dash : week.words.toLocaleString()}
      </Figure>
      <Figure name="words per minute">{none ? dash : week.wordsPerMinute.toString()}</Figure>
      <Figure name="saved so far">
        {saved === undefined || saved < 1 ? dash : shortDuration(saved)}
      </Figure>
    </dl>
  );
}

function Figure({ name, big, children }: { name: string; big?: boolean; children: ReactNode }) {
  return (
    <div className={`flex flex-col-reverse ${big ? "mr-auto" : ""}`}>
      <dt className="text-sm text-pencil">{name}</dt>
      <dd
        className={`font-semibold tracking-[-0.02em] tabular-nums ${big ? "text-2xl" : "text-lg"}`}
      >
        {children}
      </dd>
    </div>
  );
}

/** Before the first dictation: how to start, and what to set up meanwhile. */
function Empty() {
  const { settings } = useSettings();
  const { pushToTalk } = useShortcuts();
  return (
    <div className="rounded-lg bg-wash px-8 py-9 text-center">
      <p className="text-lg font-semibold">
        {pushToTalk === "" ? (
          "Add a shortcut in Settings to start"
        ) : (
          <>
            Hold <Keys shortcut={pushToTalk} className="mx-1" /> in any app and start talking
          </>
        )}
      </p>
      <p className="mx-auto mt-2 max-w-[46ch] text-pencil">
        Let go, and the text appears where your cursor is. Your dictations are kept here for{" "}
        {count(settings.historyRetentionDays, "day")}, on this computer only.
      </p>
      <div className="mt-6 flex justify-center gap-2">
        <Tip href="/dictionary" icon={<BookOpenText />}>
          Add names to the dictionary
        </Tip>
        <Tip href="/snippets" icon={<Scissors />}>
          Add a snippet
        </Tip>
      </div>
    </div>
  );
}

function Tip({ href, icon, children }: { href: string; icon: ReactNode; children: ReactNode }) {
  return (
    <Link
      href={href}
      className="inline-flex h-9 items-center gap-2 rounded-md border border-line bg-paper px-3.5 font-medium shadow-lift transition-colors hover:border-control [&_svg]:size-4 [&_svg]:text-pencil"
    >
      {icon}
      {children}
    </Link>
  );
}

type Day = { day: string; entries: Dictation[] };

/** Groups entries, which are sorted by time, by day. */
function byDay(entries: Dictation[]): Day[] {
  const days: Day[] = [];
  for (const entry of entries) {
    const day = dayLabel(entry.createdAt);
    const last = days.at(-1);
    if (last?.day === day) last.entries.push(entry);
    else days.push({ day, entries: [entry] });
  }
  return days;
}
