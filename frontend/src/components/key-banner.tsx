import { CircleAlert } from "lucide-react";
import { Link } from "wouter";
import { buttonVariants } from "@/components/ui/button";
import { useMissingKey } from "@/hooks/use-missing-key";

/**
 * Across the page under the greeting while the chosen mode has no key: what's
 * wrong and the one thing to do about it, on a 7% amber tint with a 30% amber
 * outline, an amber alert icon and the message in medium ink.
 */
export function KeyBanner() {
  const provider = useMissingKey();
  if (provider === undefined) return null;
  return (
    <div
      role="status"
      className="mb-9 flex items-center gap-3 rounded-lg border border-[color-mix(in_oklab,var(--warn)_30%,var(--paper))] bg-[color-mix(in_oklab,var(--warn)_7%,var(--paper))] py-3 pr-3 pl-4"
    >
      <CircleAlert className="size-4 shrink-0 text-warn" strokeWidth={2} aria-hidden="true" />
      <p className="mr-auto font-medium text-ink">Dictation is paused: add your {provider} key.</p>
      <Link href="/settings/transcription" className={buttonVariants({ size: "sm" })}>
        Add key
      </Link>
    </div>
  );
}
