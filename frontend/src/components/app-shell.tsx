import {
  BookOpenText,
  ChartNoAxesColumn,
  House,
  type LucideIcon,
  Scissors,
  Settings,
  Type,
} from "lucide-react";
import type { ReactNode } from "react";
import { Link, useLocation } from "wouter";
import { Wordmark } from "@/components/mark";
import { StatusHint } from "@/components/status-hint";
import { UpdateNotice } from "@/components/update-notice";

const pages: [string, string, LucideIcon][] = [
  ["/", "Home", House],
  ["/dictionary", "Dictionary", BookOpenText],
  ["/snippets", "Snippets", Scissors],
  ["/style", "Style", Type],
  ["/usage", "Usage", ChartNoAxesColumn],
];

/** The window: navigation on the left, the page on a panel. */
export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex h-full bg-canvas">
      <nav aria-label="Pages" className="flex w-60 shrink-0 flex-col px-3 pt-4 pb-3">
        {/* The logo starts where the page names do, 24 px above the first. */}
        <div className="mt-1.5 mb-6 flex h-6 items-center pl-[2.375rem]">
          <Wordmark />
        </div>
        <ul className="space-y-px">
          {pages.map(([path, label, icon]) => (
            <li key={path}>
              <NavLink path={path} label={label} icon={icon} />
            </li>
          ))}
        </ul>
        <div className="mt-auto space-y-2">
          <UpdateNotice />
          <StatusHint />
          <div className="pt-2">
            <NavLink path="/settings" label="Settings" icon={Settings} />
          </div>
        </div>
      </nav>
      <main className="my-2 mr-2 min-w-0 flex-1 overflow-hidden rounded-xl border border-line bg-paper shadow-lift dark:border-white/8 dark:shadow-[inset_0_1px_0_rgb(255_255_255/0.04)]">
        {/* Text fades out at the bottom edge instead of being cut off. */}
        <div className="h-full overflow-y-auto mask-b-from-[calc(100%-1.5rem)]">{children}</div>
      </main>
    </div>
  );
}

function NavLink({ path, label, icon: Icon }: { path: string; label: string; icon: LucideIcon }) {
  const [location] = useLocation();
  const active = path === "/" ? location === "/" : location.startsWith(path);
  return (
    <Link
      href={path}
      aria-current={active ? "page" : undefined}
      className={`flex h-9 items-center gap-3 rounded-md px-2.5 transition-colors ${
        active
          ? "bg-nav-active font-medium text-ink"
          : "text-pencil hover:bg-ink/[0.045] hover:text-ink"
      }`}
    >
      <Icon
        className={`size-4 ${active ? "text-leaf" : ""}`}
        strokeWidth={1.75}
        aria-hidden="true"
      />
      {label}
    </Link>
  );
}
