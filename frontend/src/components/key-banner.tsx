import { CircleAlert } from "lucide-react";
import { Link } from "wouter";
import { buttonVariants } from "@/components/ui/button";
import { useMissingKey } from "@/hooks/use-missing-key";

/**
 * Across the page under the greeting while the chosen mode has no key: what's
 * wrong and the one thing to do about it. A card like the others, with an
 * amber alert icon.
 */
export function KeyBanner() {
  const provider = useMissingKey();
  if (provider === undefined) return null;
  return (
    <div
      role="status"
      className="mb-9 flex items-center gap-3 rounded-lg border border-rule bg-paper py-3 pr-3 pl-4 shadow-card"
    >
      <CircleAlert className="size-4 shrink-0 text-warn" strokeWidth={2} aria-hidden="true" />
      <p className="mr-auto">
        <span className="font-medium">Dictation is paused:</span> add your {provider} key.
      </p>
      <Link href="/settings/transcription" className={buttonVariants({ size: "sm" })}>
        Add key
      </Link>
    </div>
  );
}
