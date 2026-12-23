import { useState } from "react";
import { toast } from "sonner";
import { Confirm } from "@/components/confirm";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger } from "@/components/ui/select";
import { historyActions } from "@/hooks/use-history";
import { useSettings } from "@/hooks/use-settings";
import { count } from "@/lib/format";
import { reportError } from "@/lib/report-error";

const choices = [1, 7, 30, 90, 365];

/** How long dictations are kept, and a way to delete them all. */
export function HistorySettings() {
  const { settings, update } = useSettings();
  const days = settings.historyRetentionDays;
  const options = choices.includes(days) ? choices : [...choices, days].sort((a, b) => a - b);

  return (
    <div className="flex items-center gap-2">
      <Select
        value={days.toString()}
        onValueChange={(value) => {
          update({ historyRetentionDays: Number(value) }).catch(reportError);
        }}
      >
        <SelectTrigger aria-label="Keep history for" className="w-32" />
        <SelectContent>
          {options.map((n) => (
            <SelectItem key={n} value={n.toString()}>
              {n === 365 ? "1 year" : count(n, "day")}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <ClearHistory />
    </div>
  );
}

/**
 * Deletes every dictation, after a dialog that says how many. The count is
 * read as the dialog opens, so it's never out of date.
 */
function ClearHistory() {
  const [open, setOpen] = useState(false);
  const [total, setTotal] = useState<number>();
  const show = () => {
    setTotal(undefined);
    historyActions.count().then(setTotal, reportError);
    setOpen(true);
  };
  let title = "Delete all dictations?";
  if (total === 1) title = "Delete your one dictation?";
  else if (total !== undefined) title = `Delete all ${total.toLocaleString()} dictations?`;
  return (
    <>
      <Button
        variant="outline"
        className="text-live enabled:hover:border-[color-mix(in_oklab,var(--live)_45%,var(--paper))] enabled:hover:bg-live/8"
        onClick={show}
      >
        Clear history
      </Button>
      <Confirm
        open={open}
        onOpenChange={setOpen}
        title={title}
        description="This deletes their text from this computer. Usage totals stay."
        action="Clear history"
        onConfirm={() => {
          historyActions.clear().then(() => toast("History cleared."), reportError);
        }}
      />
    </>
  );
}
