import {
  BookBookmarkIcon,
  ChartBarIcon,
  GearSixIcon,
  HouseIcon,
  type Icon,
  LightningIcon,
  PenNibIcon,
} from "@phosphor-icons/react";
import { type ReactNode, useEffect } from "react";
import { Link, useLocation } from "wouter";
import { Mark, Wordmark } from "@/components/mark";
import { StatusHint } from "@/components/status-hint";
import { Button } from "@/components/ui/button";
import { Tooltip } from "@/components/ui/tooltip";
import { UpdateNotice } from "@/components/update-notice";
import { useMoreBelow } from "@/hooks/use-more-below";

const pages: [string, string, Icon][] = [
  ["/", "Home", HouseIcon],
  ["/dictionary", "Dictionary", BookBookmarkIcon],
  ["/snippets", "Snippets", LightningIcon],
  ["/style", "Style", PenNibIcon],
  ["/usage", "Usage", ChartBarIcon],
];

const settingsPage: [string, string, Icon] = ["/settings", "Settings", GearSixIcon];

/**
 * The window: the navigation on a gray frame in one with the title bar, and the
 * page next to it, from edge to edge. In a window under 704 px, such as one
 * that's zoomed in, only its icons show.
 */
export function AppShell({ children }: { children: ReactNode }) {
  // A page's own bottom padding, 64 px, isn't more to see.
  const [scrollRef, more] = useMoreBelow(64);
  usePageName();
  return (
    <div className="relative flex h-full bg-frame">
      <SkipLink />
      <nav
        aria-label="Pages"
        className="flex w-52 shrink-0 flex-col overflow-y-auto px-2.5 pt-4 pb-2.5 text-ink max-sm:w-15 max-sm:px-2"
      >
        <div className="mb-6 flex h-7 shrink-0 items-center pl-2.5 max-sm:justify-center max-sm:pl-0 shorter:mb-4">
          <Wordmark className="max-sm:hidden" />
          <Mark className="h-5 sm:hidden" />
        </div>
        <ul className="space-y-0.5">
          {pages.map(([path, label, icon]) => (
            <li key={path}>
              <NavLink path={path} label={label} icon={icon} />
            </li>
          ))}
        </ul>
        <div className="mt-auto space-y-3 pt-3">
          <UpdateNotice />
          <StatusHint />
          <NavLink path={settingsPage[0]} label={settingsPage[1]} icon={settingsPage[2]} />
        </div>
      </nav>
      <main
        tabIndex={-1}
        className="min-w-0 flex-1 overflow-hidden rounded-tl-lg border-t border-l border-outline bg-page outline-none"
      >
        {/* Text fades out at the bottom edge instead of being cut off, while there's more of it. */}
        <div
          ref={scrollRef}
          data-scroll=""
          // What's scrolled into view or focused stops clear of a sticky header, and of the fade.
          className={`h-full scroll-pb-12 [scrollbar-gutter:stable] overflow-y-auto has-[[data-sticky-header]]:scroll-pt-36 ${more ? "mask-b-from-[calc(100%-1rem)]" : ""}`}
        >
          {children}
        </div>
      </main>
    </div>
  );
}

/** Names the document after the page, which screen readers say as it changes. */
function usePageName() {
  const [location] = useLocation();
  useEffect(() => {
    const page = [...pages.slice(1), settingsPage].find(([path]) => location.startsWith(path));
    document.title = `${page?.[1] ?? "Home"} – Voocl`;
  }, [location]);
}

/** For the keyboard, past the navigation to the page. Shows only while it has the focus. */
function SkipLink() {
  return (
    <Button
      size="md"
      className="absolute top-3 left-3 z-50 not-focus-visible:sr-only"
      onClick={() => {
        document.querySelector("main")?.focus();
      }}
    >
      Skip to the page
    </Button>
  );
}

function NavLink({ path, label, icon: Icon }: { path: string; label: string; icon: Icon }) {
  const [location] = useLocation();
  const active = path === "/" ? location === "/" : location.startsWith(path);
  return (
    // Its name, where only the icon shows.
    <Tooltip label={label} side="right" className="sm:hidden">
      <Link
        href={path}
        aria-current={active ? "page" : undefined}
        className={`flex h-8 items-center gap-2.5 rounded-md px-2.5 text-md font-medium -outline-offset-2! transition-colors max-sm:justify-center max-sm:px-0 ${
          active ? "bg-fill-hover text-ink" : "text-pencil hover:bg-fill-soft hover:text-ink"
        }`}
      >
        <Icon className="size-[17px]" weight={active ? "fill" : "regular"} aria-hidden="true" />
        <span className="max-sm:sr-only">{label}</span>
      </Link>
    </Tooltip>
  );
}
