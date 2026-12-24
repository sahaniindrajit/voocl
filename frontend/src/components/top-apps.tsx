import { AppIcon } from "@/components/app-icon";
import { card, cardTitle } from "@/components/page";
import type { UsageApp } from "@/hooks/use-usage";
import { topApps } from "@/lib/apps";
import { count } from "@/lib/format";

/** How many apps are named; the rest is one line. */
const named = 6;

type SharesProps = {
  shown: { name: string; words: number }[];
  /** All words, also those into other apps. */
  total: number;
  className?: string;
};

/** Apps with the share of the words that went into each, and a bar for it. */
function Shares({ shown, total, className = "" }: SharesProps) {
  return (
    <ul className={`grid grid-cols-1 gap-x-10 gap-y-4 ${className}`}>
      {shown.map(({ name, words }) => (
        <li key={name} className="flex items-center gap-3">
          <AppIcon name={name} />
          <div className="min-w-0 flex-1">
            <div className="flex items-baseline justify-between gap-3 text-md">
              <span className="truncate font-medium">{name === "" ? "Other apps" : name}</span>
              <span className="shrink-0 text-sm text-pencil tabular-nums">
                {percent(words, total)}
                <span className="sr-only">, {count(words, "word")}</span>
              </span>
            </div>
            {/* The track stands for all words, so the bar is as long as the percentage says. */}
            <span aria-hidden="true" className="mt-1.5 block h-1.5 rounded-full bg-track">
              <span
                data-mark=""
                className="block h-full rounded-full bg-voice"
                style={{ width: `max(6px, ${String((words / total) * 100)}%)` }}
              />
            </span>
          </div>
        </li>
      ))}
    </ul>
  );
}

const totalOf = (apps: UsageApp[]) => apps.reduce((sum, app) => sum + app.words, 0);

/** On the home page: the three apps with the most words. Nothing until there are two. */
export function AppsCard({ apps, days }: TopAppsProps) {
  const { shown } = topApps(apps, 3);
  if (shown.length < 2) return null;
  return (
    <section aria-labelledby="home-apps" className={`${card} px-5 pt-4 pb-5`}>
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="home-apps" className={cardTitle}>
          Where you dictate
        </h2>
        <p className="shrink-0 text-sm text-pencil">Last {count(days, "day")}</p>
      </div>
      <Shares shown={shown} total={totalOf(apps)} className="mt-3.5" />
    </section>
  );
}

type TopAppsProps = {
  apps: UsageApp[];
  /** How many days back the history goes. */
  days: number;
};

/** Where the words went: the apps with the most, each with a bar for its share. */
export function TopApps({ apps, days }: TopAppsProps) {
  const { shown, rest } = topApps(apps, named);
  const total = totalOf(apps);
  return (
    <section aria-labelledby="top-apps" className={`${card} mt-6 px-5 pt-4 pb-5`}>
      <div className="flex items-baseline justify-between gap-4">
        <h2 id="top-apps" className="text-heading font-semibold tracking-[-0.012em]">
          Where you dictate
        </h2>
        <p className="text-sm text-pencil">Last {count(days, "day")}</p>
      </div>
      {shown.length === 0 ? (
        <p className="mt-3 text-md text-pencil">The apps you dictate into will be listed here.</p>
      ) : (
        <Shares shown={shown} total={total} className="mt-4 @2xl:grid-cols-2" />
      )}
      {rest.apps > 0 && (
        <p className="mt-4 text-sm text-pencil">
          {count(rest.words, "word")} in {count(rest.apps, "more app")}
        </p>
      )}
    </section>
  );
}

/** A share as a whole percentage; what's less than one still counts. */
function percent(part: number, total: number): string {
  const share = (part / total) * 100;
  return share < 1 ? "<1%" : `${String(Math.round(share))}%`;
}
