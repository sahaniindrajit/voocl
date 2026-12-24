import { Search } from "lucide-react";
import { useDeferredValue, useState } from "react";
import { DictationEntry } from "@/components/dictation-entry";
import { HomeEmpty, NextSteps } from "@/components/home-empty";
import { HomeStats } from "@/components/home-stats";
import { KeyBanner } from "@/components/key-banner";
import { LoadError } from "@/components/load-error";
import { groupLabel, Page, SectionHeader } from "@/components/page";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { type Dictation, useHistory } from "@/hooks/use-history";
import { useMissingKey } from "@/hooks/use-missing-key";
import { useModelWait } from "@/hooks/use-model-wait";
import { useNow } from "@/hooks/use-now";
import { useUsage } from "@/hooks/use-usage";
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
      {summary !== undefined && !firstRun && <HomeStats week={summary.week} />}
      {!empty && (
        <SectionHeader
          title="History"
          tools={
            <div className="relative w-60">
              <Search
                className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-pencil"
                aria-hidden="true"
              />
              <Input
                type="search"
                aria-label="Search history"
                placeholder="Search"
                className="h-8 pl-8 text-md"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                }}
              />
            </div>
          }
        />
      )}
      {history.error !== undefined && <LoadError message={history.error} />}
      {empty && <HomeEmpty />}
      {history.entries?.length === 0 && searching && (
        <p className="rounded-lg bg-wash px-5 py-8 text-center text-pencil">
          No dictation contains “{search.trim()}”.
        </p>
      )}
      <div>
        {byDay(history.entries ?? []).map(({ day, entries }) => (
          <section key={day} aria-label={day} className="not-first:mt-6">
            <h3 className={`mb-2 ${groupLabel}`}>{day}</h3>
            <div className="rounded-lg border border-outline bg-paper shadow-card">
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
      {nextSteps && <NextSteps className="mt-10" />}
    </Page>
  );
}

function greeting(hour: number): string {
  if (hour < 5 || hour >= 18) return "Good evening";
  if (hour < 12) return "Good morning";
  return "Good afternoon";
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
