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
      <Confirm
        title="Clear the history?"
        description="This deletes the text of all dictations. Usage totals stay."
        action="Clear history"
        onConfirm={() => {
          historyActions.clear().then(() => toast("History cleared."), reportError);
        }}
      >
        <Button variant="outline" className="enabled:hover:border-live/50 enabled:hover:text-live">
          Clear history
        </Button>
      </Confirm>
    </div>
  );
}
