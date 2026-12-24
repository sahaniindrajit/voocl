import {
  BookBookmarkIcon,
  ChartBarIcon,
  GearSixIcon,
  HouseIcon,
  type Icon,
  LightningIcon,
  MoonIcon,
  PenNibIcon,
  SunIcon,
} from "@phosphor-icons/react";
import { type ReactNode, useEffect } from "react";
import { Link, useLocation } from "wouter";
import { Mark, Wordmark } from "@/components/mark";
import { StatusHint } from "@/components/status-hint";
import { Button } from "@/components/ui/button";
import { Tooltip } from "@/components/ui/tooltip";
import { UpdateNotice } from "@/components/update-notice";
import { useDark } from "@/hooks/use-dark";
import { useMoreBelow } from "@/hooks/use-more-below";
import { Theme, useSettings } from "@/hooks/use-settings";
import { reportError } from "@/lib/report-error";

const pages: [string, string, Icon][] = [
  ["/", "Home", HouseIcon],
  ["/dictionary", "Dictionary", BookBookmarkIcon],
  ["/snippets", "Snippets", LightningIcon],
  ["/style", "Style", PenNibIcon],
  ["/usage", "Usage", ChartBarIcon],
];

const settingsPage: [string, string, Icon] = ["/settings", "Settings", GearSixIcon];

/**
 * The window: the frame in the logo's green with the navigation on it, and
 * the page as a sheet on the frame. The frame is dark in both themes. In a
 * window under 704 px, such as one that's zoomed in, only its icons show.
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
        data-theme="dark"
        className="flex w-57 shrink-0 flex-col overflow-y-auto px-3 pt-5 pb-3 text-ink max-sm:w-15 max-sm:px-2"
      >
        <div className="mb-7 flex h-7 shrink-0 items-center pl-3 max-sm:justify-center max-sm:pl-0 shorter:mb-4">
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
          <div className="flex items-center gap-1 max-sm:flex-col-reverse max-sm:items-stretch">
            <div className="flex-1">
              <NavLink path={settingsPage[0]} label={settingsPage[1]} icon={settingsPage[2]} />
            </div>
            <ThemeButton />
          </div>
        </div>
      </nav>
      <main
        tabIndex={-1}
        className="my-2 mr-2 min-w-0 flex-1 overflow-hidden rounded-xl bg-page shadow-[0_0_0_1px_rgb(255_255_255/0.06)] outline-none"
      >
        {/* Text fades out at the bottom edge instead of being cut off, while there's more of it. */}
        <div
          ref={scrollRef}
          data-scroll=""
          // What's scrolled into view or focused stops clear of a sticky header, and of the fade.
          className={`h-full scroll-pb-12 overflow-y-auto has-[[data-sticky-header]]:scroll-pt-36 ${more ? "mask-b-from-[calc(100%-1.75rem)]" : ""}`}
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
    <Tooltip label={label} side="right" onFrame className="sm:hidden">
      <Link
        href={path}
        aria-current={active ? "page" : undefined}
        className={`flex h-9 items-center gap-3 rounded-md px-3 text-md font-medium -outline-offset-2! transition-colors max-sm:justify-center max-sm:px-0 ${
          active
            ? "bg-white/[0.12] text-white"
            : "text-white/75 hover:bg-white/[0.06] hover:text-white"
        }`}
      >
        <Icon
          className={`size-[18px] ${active ? "text-leaf" : ""}`}
          weight={active ? "fill" : "regular"}
          aria-hidden="true"
        />
        <span className="max-sm:sr-only">{label}</span>
      </Link>
    </Tooltip>
  );
}

/** Switches between light and dark right away. Settings can follow the system again. */
function ThemeButton() {
  const { update } = useSettings();
  const dark = useDark();
  const label = dark ? "Switch to light" : "Switch to dark";
  return (
    <Tooltip label={label} onFrame align="end">
      <Button
        variant="icon"
        aria-label={label}
        className="size-9 rounded-md text-white/75 enabled:hover:bg-white/[0.08] enabled:hover:text-white max-sm:w-full max-sm:[&_svg]:size-[18px]"
        onClick={() => {
          update({ theme: dark ? Theme.ThemeLight : Theme.ThemeDark }).catch(reportError);
        }}
      >
        {dark ? <SunIcon /> : <MoonIcon />}
      </Button>
    </Tooltip>
  );
}
