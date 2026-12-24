import { WarningCircleIcon } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";

/** Says that the content of a page couldn't be loaded, with a way to try again. */
export function LoadError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div
      role="alert"
      className="mb-6 flex items-center gap-3 rounded-lg border border-live-line bg-live-tint py-3 pr-3 pl-4"
    >
      <WarningCircleIcon className="size-5 shrink-0 text-live" weight="fill" aria-hidden="true" />
      <p className="mr-auto min-w-0 font-medium text-ink">{message}</p>
      <Button variant="secondary" onClick={onRetry}>
        Try again
      </Button>
    </div>
  );
}
