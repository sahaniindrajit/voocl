import { InfoIcon } from "@phosphor-icons/react";
import { useState } from "react";
import { toast } from "sonner";
import { Confirm } from "@/components/confirm";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger } from "@/components/ui/select";
import { historyActions } from "@/hooks/use-history";
import { useSettings } from "@/hooks/use-settings";
import { count } from "@/lib/format";
import { reportError } from "@/lib/report-error";
import { undoToast } from "@/lib/undo-toast";

const choices = [1, 7, 30, 90, 365];

const lengthOf = (days: number) => (days === 365 ? "1 year" : count(days, "day"));

/** How long dictations are kept. The element with hintId says more about it. */
export function RetentionSelect({ hintId }: { hintId: string }) {
  const { settings, update } = useSettings();
  const days = settings.historyRetentionDays;
  const options = choices.includes(days) ? choices : [...choices, days].sort((a, b) => a - b);

  return (
    <Select
      value={days.toString()}
      onValueChange={(value) => {
        const chosen = Number(value);
        update({ historyRetentionDays: chosen }).then(() => {
          // Older ones go away for good at the next check, so there's a way back until then.
          if (chosen < days)
            undoToast(
              `Dictations older than ${lengthOf(chosen)} will be deleted`,
              () => update({ historyRetentionDays: days }),
              () => document.querySelector<HTMLElement>(`[aria-describedby="${hintId}"]`),
              { icon: <InfoIcon className="size-5" aria-hidden="true" /> },
            );
        }, reportError);
      }}
    >
      <SelectTrigger
        aria-label="Keep dictations for"
        aria-describedby={hintId}
        className="w-52 max-w-full"
      />
      <SelectContent>
        {options.map((n) => (
          <SelectItem key={n} value={n.toString()}>
            {lengthOf(n)}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

/**
 * Deletes every dictation, after a dialog that says how many. The count is
 * read as the dialog opens, so it's never out of date. Cancel has the focus.
 */
export function ClearHistory() {
  const [open, setOpen] = useState(false);
  const [total, setTotal] = useState<number>();
  const show = () => {
    setTotal(undefined);
    historyActions.count().then(setTotal, reportError);
    setOpen(true);
  };
  let title = "Delete all dictations?";
  let action = "Delete all dictations";
  if (total === 1) {
    title = "Delete your one dictation?";
    action = "Delete 1 dictation";
  } else if (total !== undefined) {
    title = `Delete all ${total.toLocaleString()} dictations?`;
    action = `Delete ${total.toLocaleString()} dictations`;
  }
  return (
    <>
      <Button
        variant="secondary"
        className="text-live"
        aria-label="Clear all history"
        onClick={show}
      >
        Clear all…
      </Button>
      <Confirm
        open={open}
        onOpenChange={setOpen}
        title={title}
        description={
          <>
            Deletes their text from this computer. This can’t be undone.{" "}
            <span className="whitespace-nowrap">Usage totals stay.</span>
          </>
        }
        action={action}
        onConfirm={() => {
          historyActions.clear().then(() => toast.success("History cleared"), reportError);
        }}
      />
    </>
  );
}
