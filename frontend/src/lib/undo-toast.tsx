import type { ReactNode } from "react";
import { toast } from "sonner";
import { isMac } from "@/lib/platform";
import { reportError } from "@/lib/report-error";
import { whenThere } from "@/lib/when-there";

/** How long what was removed can be brought back, in milliseconds. */
const undoFor = 10_000;

/**
 * Says that something was removed, with a way back for a few seconds: the
 * button, or Ctrl+Z. Once it's back, the keyboard goes on from what find
 * returns. icon stands in for the check. Returns the message's ID.
 */
export function undoToast(
  message: string,
  undo: () => Promise<unknown>,
  find: () => HTMLElement | null | undefined,
  { icon }: { icon?: ReactNode } = {},
) {
  return toast.success(message, {
    icon,
    duration: undoFor,
    action: {
      label: (
        <>
          Undo
          <span data-undo="" aria-hidden="true" className="ml-2 font-medium opacity-65">
            {isMac ? "⌘Z" : "Ctrl Z"}
          </span>
        </>
      ),
      onClick: () => {
        undo().then(() => {
          whenThere(() => {
            const el = find();
            el?.focus();
            return el != null;
          });
        }, reportError);
      },
    },
  });
}

/** Brings back what was removed last, while its message still shows. Returns whether there was one. */
export function undoLast(): boolean {
  // The newest message comes first.
  const label = document.querySelector('[data-sonner-toast][data-removed="false"] [data-undo]');
  const button = label?.closest("button") ?? null;
  button?.click();
  return button !== null;
}
