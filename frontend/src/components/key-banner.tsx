import { WarningCircleIcon } from "@phosphor-icons/react";
import { Link } from "wouter";
import { buttonVariants } from "@/components/ui/button";
import { useMissingKey } from "@/hooks/use-missing-key";

/**
 * Across the page under the greeting while the chosen mode has no key: what's
 * wrong and the one thing to do about it, on the amber tint with its amber
 * outline, an amber alert icon and the message in medium ink.
 */
export function KeyBanner() {
  const provider = useMissingKey();
  if (provider === undefined) return null;
  return (
    <div
      role="status"
      className="mb-6 flex items-center gap-3 rounded-lg border border-warn-line bg-warn-tint py-3 pr-3 pl-4"
    >
      <WarningCircleIcon className="size-5 shrink-0 text-warn" weight="fill" aria-hidden="true" />
      <p className="mr-auto font-medium text-ink">Dictation is paused: add your {provider} key.</p>
      <Link href="/settings/transcription" className={buttonVariants({ size: "sm" })}>
        Add key
      </Link>
    </div>
  );
}
