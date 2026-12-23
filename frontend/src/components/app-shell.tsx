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
import { Link } from "wouter";
import { Logo } from "@/components/mark";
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
      <nav className="flex w-56 shrink-0 flex-col px-3 pt-4 pb-3">
        <div className="mb-6 flex items-center gap-2.5 px-2.5">
          <Logo className="size-7" />
          <span className="text-lg font-bold tracking-tight">Voocl</span>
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
          <NavLink path="/settings" label="Settings" icon={Settings} />
        </div>
      </nav>
      <main className="my-2 mr-2 min-w-0 flex-1 overflow-y-auto rounded-2xl border border-rule bg-paper">
        {children}
      </main>
    </div>
  );
}

function NavLink({ path, label, icon: Icon }: { path: string; label: string; icon: LucideIcon }) {
  return (
    <Link
      href={path}
      className={(active) =>
        `flex h-9 items-center gap-3 rounded-lg px-2.5 font-medium transition-colors ${
          active
            ? "bg-paper text-ink shadow-xs ring-1 ring-rule"
            : "text-pencil hover:bg-wash hover:text-ink"
        }`
      }
    >
      <Icon className="size-[1.125rem]" strokeWidth={1.75} aria-hidden="true" />
      {label}
    </Link>
  );
}
