import type { ReactNode } from "react";

/**
 * The setup's window, as the app's: the frame in the logo's green, with what
 * leads through the setup on it, and the step as a sheet on its right.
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
      <div data-theme="dark" className="flex min-w-0 flex-col text-ink">
        {aside}
      </div>
      <div className="my-2 mr-2 flex min-h-0 min-w-0 flex-col overflow-hidden rounded-xl bg-page shadow-[0_0_0_1px_rgb(255_255_255/0.06)] max-sm:has-[[data-demo]]:ml-2">
        {children}
      </div>
    </main>
  );
}
