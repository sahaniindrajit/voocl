import type { ReactNode } from "react";
import { Link } from "wouter";
import { StatusHint } from "@/components/status-hint";
import { UpdateNotice } from "@/components/update-notice";

const pages = [
  ["/", "History"],
  ["/dictionary", "Dictionary"],
  ["/snippets", "Snippets"],
  ["/style", "Style"],
  ["/usage", "Usage"],
  ["/settings", "Settings"],
] as const;

/** The window with its navigation. */
export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex h-full">
      <nav className="flex w-36 shrink-0 flex-col justify-between pt-5 pb-6 pl-6">
        <ul>
          {pages.map(([path, label]) => (
            <li key={path}>
              <Link
                href={path}
                className={(active) =>
                  `-mx-1 block rounded px-1 py-1 ${active ? "font-semibold text-ink" : "text-pencil hover:text-ink"}`
                }
              >
                {label}
              </Link>
            </li>
          ))}
        </ul>
        <div>
          <UpdateNotice />
          <StatusHint />
        </div>
      </nav>
      <main className="min-w-0 flex-1 overflow-y-auto">{children}</main>
    </div>
  );
}
