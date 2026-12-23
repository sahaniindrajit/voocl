import { Search } from "lucide-react";
import { useDeferredValue, useState } from "react";
import { DictationEntry } from "@/components/dictation-entry";
import { Keys } from "@/components/keys";
import { LoadError } from "@/components/load-error";
import { Page, Section } from "@/components/page";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { type Dictation, useHistory } from "@/hooks/use-history";
import { useSettings } from "@/hooks/use-settings";
import { useShortcuts } from "@/hooks/use-shortcuts";
import { useUsage } from "@/hooks/use-usage";
import { count, dayLabel, duration } from "@/lib/format";

/** The home page: how to dictate, a few numbers, and the history. */
export function HistoryPage() {
  const [search, setSearch] = useState("");
  const history = useHistory(useDeferredValue(search.trim()));
  const { pushToTalk } = useShortcuts();

  return (
    <Page
      title={greeting(new Date().getHours())}
      intro={
        pushToTalk === "" ? (
          "Add a shortcut in Settings to start dictating."
        ) : (
          <>
            Hold <Keys shortcut={pushToTalk} className="mx-0.5" /> and speak in any app. Let go, and
            the text appears where your cursor is.
          </>
        )
      }
    >
      <Numbers />
      <div className="mb-4 flex items-center justify-between gap-6">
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
      {history.error !== undefined && <LoadError message={history.error} />}
      {history.entries?.length === 0 && <Empty searching={search.trim() !== ""} />}
      {byDay(history.entries ?? []).map(({ day, entries }) => (
        <Section key={day} title={day} className="mb-6">
          {entries.map((entry) => (
            <DictationEntry key={entry.id} entry={entry} />
          ))}
        </Section>
      ))}
      {history.hasOlder && (
        <Button variant="outline" onClick={history.showOlder}>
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

/** This week's words, speed and time saved. */
function Numbers() {
  const { summary } = useUsage();
  if (summary === undefined || summary.allTime.dictations === 0) return null;
  const week = summary.week;
  const figures = [
    [week.words.toLocaleString(), "words this week"],
    [week.words === 0 ? "–" : week.wordsPerMinute.toString(), "words per minute"],
    [duration(summary.allTime.savedSeconds), "of typing saved"],
  ] as const;
  return (
    <dl className="mb-9 grid grid-cols-3 divide-x divide-rule rounded-xl border border-rule">
      {figures.map(([value, name]) => (
        <div key={name} className="px-5 py-4">
          <dd className="text-2xl font-bold tracking-tight tabular-nums">{value}</dd>
          <dt className="text-sm text-pencil">{name}</dt>
        </div>
      ))}
    </dl>
  );
}

function Empty({ searching }: { searching: boolean }) {
  const { settings } = useSettings();
  return (
    <div className="rounded-xl border border-dashed border-line px-6 py-10 text-center text-pencil">
      {searching
        ? "No dictation contains that."
        : `Your dictations appear here and stay for ${count(settings.historyRetentionDays, "day")}, on this computer only.`}
    </div>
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
