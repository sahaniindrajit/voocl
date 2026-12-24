import { AppIcon } from "@/components/app-icon";
import { card } from "@/components/page";
import type { UsageApp } from "@/hooks/use-usage";
import { topApps } from "@/lib/apps";
import { count } from "@/lib/format";

/** How many apps are named; the rest is one line. */
const named = 6;

type TopAppsProps = {
  apps: UsageApp[];
  /** How many days back the history goes. */
  days: number;
  className?: string;
};

/** Where the words went: the apps with the most, each with a bar for its share. */
export function TopApps({ apps, days, className = "" }: TopAppsProps) {
  const { shown, rest } = topApps(apps, named);
  const most = shown[0]?.words ?? 0;
  const total = apps.reduce((sum, app) => sum + app.words, 0);
  return (
    <section aria-labelledby="top-apps" className={`${card} px-5 pt-4.5 pb-5 ${className}`}>
      <div className="flex items-baseline justify-between gap-4">
        <h2 id="top-apps" className="text-heading font-semibold tracking-[-0.012em]">
          Where you dictate
        </h2>
        <p className="text-sm text-pencil">Last {count(days, "day")}</p>
      </div>
      {shown.length === 0 ? (
        <p className="mt-3 text-md text-pencil">The apps you dictate into will be listed here.</p>
      ) : (
        <ul className="mt-5 space-y-4.5">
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
                <span aria-hidden="true" className="mt-1.5 block h-1.5 rounded-full bg-heat-0">
                  <span
                    className="block h-full rounded-full bg-voice"
                    style={{ width: `max(6px, ${String((words / most) * 100)}%)` }}
                  />
                </span>
              </div>
            </li>
          ))}
        </ul>
      )}
      {rest.apps > 0 && (
        <p className="mt-4.5 pl-10 text-sm text-pencil">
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
