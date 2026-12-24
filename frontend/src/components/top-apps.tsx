import { AppIcon } from "@/components/app-icon";
import { list, rowStyle } from "@/components/page";
import type { UsageApp } from "@/hooks/use-usage";
import { topApps } from "@/lib/apps";
import { count } from "@/lib/format";

/** How many apps are named; the rest is one line. */
const named = 6;

const totalOf = (apps: UsageApp[]) => apps.reduce((sum, app) => sum + app.words, 0);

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
    <section aria-labelledby="top-apps" className="mt-12">
      <div className="mb-1 flex items-baseline justify-between gap-4">
        <h2 id="top-apps" className="text-heading font-semibold">
          Where you dictate
        </h2>
        <p className="text-sm text-pencil">Last {count(days, "day")}</p>
      </div>
      {shown.length === 0 ? (
        <p className="text-md text-pencil">The apps you dictate into will be listed here.</p>
      ) : (
        <ul className={list}>
          {shown.map(({ name, words }) => (
            <li
              key={name}
              className={`${rowStyle} grid min-h-11 grid-cols-[1.5rem_minmax(0,11rem)_minmax(0,1fr)_3rem] items-center gap-3 text-base`}
            >
              <AppIcon name={name} className="size-6" />
              <span className="truncate font-medium">{name === "" ? "Other apps" : name}</span>
              {/* As long as the percentage says: the whole width would be all words. */}
              <span aria-hidden="true" className="block h-1.5">
                <span
                  data-mark=""
                  className="block h-full rounded-xs bg-bar"
                  style={{ width: `max(3px, ${String((words / total) * 100)}%)` }}
                />
              </span>
              <span className="text-right text-pencil tabular-nums">
                {percent(words, total)}
                <span className="sr-only">, {count(words, "word")}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
      {rest.apps > 0 && (
        <p className="mt-3 text-sm text-pencil">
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
