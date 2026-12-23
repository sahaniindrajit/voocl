import { Pencil } from "lucide-react";
import { rowActions } from "@/components/dictation-entry";
import { Button } from "@/components/ui/button";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { MoreMenu } from "@/components/ui/menu-button";
import { Tooltip } from "@/components/ui/tooltip";
import { Arrow, line } from "@/components/vocabulary-form";
import type { Entry } from "@/hooks/use-vocabulary";
import { reportError } from "@/lib/report-error";
import type { VocabularyLabels } from "@/lib/vocabulary";

type VocabularyEntryProps = {
  entry: Entry;
  labels: VocabularyLabels;
  onEdit: () => void;
  onDelete: () => Promise<void>;
};

/**
 * A line of the dictionary or the snippets: what's said, an arrow, and what's
 * written. A word without a misheard form leaves the left empty.
 */
export function VocabularyEntry({ entry, labels, onEdit, onDelete }: VocabularyEntryProps) {
  const alone = entry.said === "" || entry.said === entry.written;
  return (
    <div className={`${line} group items-baseline py-3 hover:bg-wash`}>
      <p className="col-start-2 min-w-0 font-medium break-words select-text">
        {alone ? "" : labels.quoted ? `“${entry.said}”` : entry.said}
      </p>
      {!alone && <Arrow className="translate-y-0.5" />}
      <p className="col-start-4 line-clamp-2 min-w-0 break-words whitespace-pre-wrap select-text">
        {entry.written}
      </p>
      <div className={`col-start-5 -my-1.5 self-center ${rowActions}`}>
        <Tooltip label="Edit">
          <Button variant="icon" aria-label={`Edit ${entry.written}`} onClick={onEdit}>
            <Pencil />
          </Button>
        </Tooltip>
        <MoreMenu label={`More for ${entry.written}`}>
          <DropdownMenuItem
            destructive
            onSelect={() => {
              onDelete().catch(reportError);
            }}
          >
            Delete
          </DropdownMenuItem>
        </MoreMenu>
      </div>
    </div>
  );
}
