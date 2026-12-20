import { useDeferredValue, useState } from "react";
import { DictationEntry } from "@/components/dictation-entry";
import { LoadError } from "@/components/load-error";
import { Page, Row } from "@/components/page";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { type Dictation, useHistory } from "@/hooks/use-history";
import { useSettings } from "@/hooks/use-settings";
import { useShortcuts } from "@/hooks/use-shortcuts";
import { count, dayLabel } from "@/lib/format";

export function HistoryPage() {
  const [search, setSearch] = useState("");
  const history = useHistory(useDeferredValue(search.trim()));

  return (
    <Page
      title="History"
      tools={
        <Input
          type="search"
          aria-label="Search history"
          placeholder="Search"
          className="max-w-52"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
          }}
        />
      }
    >
      {history.error !== undefined && <LoadError message={history.error} />}
      {history.entries?.length === 0 && <Empty searching={search.trim() !== ""} />}
      {byDay(history.entries ?? []).map(({ day, entries }) => (
        <section key={day} aria-label={day} className="mb-6">
          <Row margin={<h2 className="font-semibold">{day}</h2>} />
          {entries.map((entry) => (
            <DictationEntry key={entry.id} entry={entry} />
          ))}
        </section>
      ))}
      {history.hasOlder && (
        <Row>
          <Button variant="outline" onClick={history.showOlder}>
            Show older
          </Button>
        </Row>
      )}
    </Page>
  );
}

function Empty({ searching }: { searching: boolean }) {
  const { settings } = useSettings();
  const { pushToTalk } = useShortcuts();
  return (
    <Row>
      <p className="max-w-[26rem] text-pencil">
        {searching
          ? "No dictation contains that."
          : `Click into any text field, hold ${pushToTalk || "your shortcut"} and speak. What you said stays here for ${count(settings.historyRetentionDays, "day")}, on this computer only.`}
      </p>
    </Row>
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
