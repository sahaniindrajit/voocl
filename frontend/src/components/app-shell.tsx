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
import { useMoreBelow } from "@/hooks/use-more-below";

const pages: [string, string, LucideIcon][] = [
  ["/", "Home", House],
  ["/dictionary", "Dictionary", BookOpenText],
  ["/snippets", "Snippets", Scissors],
  ["/style", "Style", Type],
  ["/usage", "Usage", ChartNoAxesColumn],
];

/** The window: navigation on the left, the page on a panel. */
export function AppShell({ children }: { children: ReactNode }) {
  // A page's own bottom padding, 56 px, isn't more to see.
  const [scrollRef, more] = useMoreBelow(56);
  return (
    <div className="flex h-full bg-canvas">
      <nav aria-label="Pages" className="flex w-60 shrink-0 flex-col px-3 pt-4 pb-3">
        {/*
         * The mark's left edge where the icons are drawn (24 px from the window's edge, past the
         * icons' own 2 px inset), its top 24 px from the window's top and its foot 28 px above
         * the first page.
         */}
        <div className="mt-[7.6px] mb-7 flex pl-3">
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
      <main className="my-2 mr-2 min-w-0 flex-1 overflow-hidden rounded-xl border border-frame bg-paper shadow-lift dark:shadow-[inset_0_1px_0_rgb(255_255_255/0.04)]">
        {/* Text fades out at the bottom edge instead of being cut off, while there's more of it. */}
        <div
          ref={scrollRef}
          // Under a sticky header (85 px) and its 16 px fade, what's scrolled into view or
          // focused stops 104 px down, so no heading sits half under it.
          className={`h-full overflow-y-auto has-[[data-sticky-header]]:scroll-pt-26 ${more ? "mask-b-from-[calc(100%-1.5rem)]" : ""}`}
        >
          {children}
        </div>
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
          : "text-pencil hover:bg-ink/[0.035] hover:text-ink"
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
