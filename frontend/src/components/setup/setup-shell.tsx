import type { ReactNode } from "react";

/**
 * The setup's window, as the app's: the gray frame with the steps on it, and
 * the step on the page on its right.
 */
export function SetupShell({
  aside,
  asideClass,
  children,
}: {
  aside: ReactNode;
  asideClass: string;
  children: ReactNode;
}) {
  return (
    <main className={`grid h-full bg-frame ${asideClass}`}>
      <div className="flex min-w-0 flex-col text-ink">{aside}</div>
      <div className="flex min-h-0 min-w-0 flex-col overflow-hidden rounded-tl-lg border-t border-l border-outline bg-page">
        {children}
      </div>
    </main>
  );
}
