import { Search } from "lucide-react";
import { useDeferredValue, useState } from "react";
import { DictationEntry } from "@/components/dictation-entry";
import { HomeEmpty } from "@/components/home-empty";
import { HomeStats } from "@/components/home-stats";
import { LoadError } from "@/components/load-error";
import { Page } from "@/components/page";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { type Dictation, useHistory } from "@/hooks/use-history";
import { type Totals, useUsage } from "@/hooks/use-usage";
import { count, dayLabel } from "@/lib/format";

/** The home page: what was dictated today, a few numbers, and the history. */
export function HistoryPage() {
  const [search, setSearch] = useState("");
  const history = useHistory(useDeferredValue(search.trim()));
  const { summary } = useUsage();
  const searching = search.trim() !== "";
  const empty = history.entries?.length === 0 && !searching;

  return (
    <Page title={greeting(new Date().getHours())} intro={<Today today={summary?.today} />}>
      {summary !== undefined && summary.allTime.dictations > 0 && <HomeStats week={summary.week} />}
      {!empty && (
        <div className="mb-4 flex items-center justify-between gap-6">
          <h2 className="font-semibold">History</h2>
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
      {empty && <HomeEmpty />}
      {history.entries?.length === 0 && searching && (
        <p className="rounded-lg bg-wash px-5 py-8 text-center text-pencil">
          No dictation contains “{search.trim()}”.
        </p>
      )}
      <div className="space-y-6">
        {byDay(history.entries ?? []).map(({ day, entries }) => (
          <section key={day} aria-label={day}>
            <h3 className="mb-1.5 text-sm font-semibold text-pencil">{day}</h3>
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
