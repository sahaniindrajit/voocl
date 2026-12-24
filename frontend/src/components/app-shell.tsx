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
import type { ReactNode } from "react";
import { Link, useLocation } from "wouter";
import { Wordmark } from "@/components/mark";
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

/**
 * The window: the frame in the logo's green with the navigation on it, and
 * the page as a sheet on the frame. The frame is dark in both themes.
 */
export function AppShell({ children }: { children: ReactNode }) {
  // A page's own bottom padding, 64 px, isn't more to see.
  const [scrollRef, more] = useMoreBelow(64);
  return (
    <div className="flex h-full bg-frame">
      <nav
        aria-label="Pages"
        data-theme="dark"
        className="flex w-57 shrink-0 flex-col px-3 pt-5 pb-3 text-ink"
      >
        <div className="mb-7 flex h-7 items-center pl-3">
          <Wordmark />
        </div>
        <ul className="space-y-0.5">
          {pages.map(([path, label, icon]) => (
            <li key={path}>
              <NavLink path={path} label={label} icon={icon} />
            </li>
          ))}
        </ul>
        <div className="mt-auto space-y-3">
          <UpdateNotice />
          <StatusHint />
          <div className="flex items-center gap-1">
            <div className="flex-1">
              <NavLink path="/settings" label="Settings" icon={GearSixIcon} />
            </div>
            <ThemeButton />
          </div>
        </div>
      </nav>
      <main className="my-2 mr-2 min-w-0 flex-1 overflow-hidden rounded-xl bg-page shadow-[0_0_0_1px_rgb(255_255_255/0.06)]">
        {/* Text fades out at the bottom edge instead of being cut off, while there's more of it. */}
        <div
          ref={scrollRef}
          // What's scrolled into view or focused stops clear of a sticky header.
          className={`h-full overflow-y-auto has-[[data-sticky-header]]:scroll-pt-36 ${more ? "mask-b-from-[calc(100%-1.75rem)]" : ""}`}
        >
          {children}
        </div>
      </main>
    </div>
  );
}

function NavLink({ path, label, icon: Icon }: { path: string; label: string; icon: Icon }) {
  const [location] = useLocation();
  const active = path === "/" ? location === "/" : location.startsWith(path);
  return (
    <Link
      href={path}
      aria-current={active ? "page" : undefined}
      className={`flex h-9 items-center gap-3 rounded-[10px] px-3 text-md font-medium transition-colors ${
        active
          ? "bg-white/[0.12] text-white"
          : "text-white/70 hover:bg-white/[0.06] hover:text-white"
      }`}
    >
      <Icon
        className={`size-[18px] ${active ? "text-leaf" : ""}`}
        weight={active ? "fill" : "regular"}
        aria-hidden="true"
      />
      {label}
    </Link>
  );
}

/** Switches between light and dark right away. Settings can follow the system again. */
function ThemeButton() {
  const { update } = useSettings();
  const dark = useDark();
  const label = dark ? "Switch to light" : "Switch to dark";
  return (
    <Tooltip label={label}>
      <Button
        variant="icon"
        aria-label={label}
        className="size-9 rounded-[10px] text-white/70 enabled:hover:bg-white/[0.08] enabled:hover:text-white"
        onClick={() => {
          update({ theme: dark ? Theme.ThemeLight : Theme.ThemeDark }).catch(reportError);
        }}
      >
        {dark ? <SunIcon /> : <MoonIcon />}
      </Button>
    </Tooltip>
  );
}
