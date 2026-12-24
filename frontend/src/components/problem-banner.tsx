import { WarningCircleIcon } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { useFix } from "@/hooks/use-fix";
import { useMissingKey } from "@/hooks/use-missing-key";
import { useStatus } from "@/hooks/use-status";

/**
 * Across the page under its title while Voocl can't dictate: what's wrong and
 * the one thing to do about it, on the amber tint. keyOnly leaves out what the
 * page says itself, which is all but a missing key: before the first dictation.
 */
export function ProblemBanner({ keyOnly }: { keyOnly: boolean }) {
  const { problem } = useStatus();
  const missingKey = useMissingKey();
  const run = useFix();
  if (problem === undefined || (keyOnly && missingKey === undefined)) return null;
  return (
    <div
      role="status"
      className="mb-6 flex items-center gap-3 rounded-lg border border-warn-line bg-warn-tint py-3 pr-3 pl-4"
    >
      <WarningCircleIcon className="size-5 shrink-0 text-warn" weight="fill" aria-hidden="true" />
      <p className="mr-auto font-medium text-ink">
        {keyOnly ? `Add your ${String(missingKey)} key to start dictating.` : problem.says}
      </p>
      <Button
        onClick={() => {
          run(problem.fix);
        }}
      >
        {problem.fix.label}
      </Button>
    </div>
  );
}
