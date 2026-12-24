import { whenThere } from "@/lib/when-there";

/** Where a fix is on its page: the key's field, the model's download, permissions, a shortcut. */
export type FixTarget = "key" | "model" | "permissions" | "shortcut";

const focusable = "input, button, select, textarea, a[href], [tabindex]";

/** Opens the page a fix is on, and goes to it as soon as it's there. */
export function openFix(navigate: (path: string) => void, href: string, target: FixTarget): void {
  navigate(href);
  whenThere(() => focusFix(target));
}

/**
 * Scrolls to what fixes a problem on the page that's open and focuses it,
 * or the first control in it. Returns whether it's on the page.
 */
export function focusFix(target: FixTarget): boolean {
  const el = document.querySelector<HTMLElement>(`[data-fix="${target}"]`);
  if (el === null) return false;
  el.scrollIntoView({ block: "nearest", behavior: "smooth" });
  const control = el.matches(focusable) ? el : el.querySelector<HTMLElement>(focusable);
  control?.focus({ preventScroll: true });
  return true;
}
