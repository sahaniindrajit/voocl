import { Pencil } from "lucide-react";
import { rowActions } from "@/components/dictation-entry";
import { Button } from "@/components/ui/button";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { MoreMenu } from "@/components/ui/menu-button";
import { Tooltip } from "@/components/ui/tooltip";
import { Arrow, columns } from "@/components/vocabulary-form";
import type { Entry } from "@/hooks/use-vocabulary";
import { reportError } from "@/lib/report-error";
import { order, type VocabularyLabels } from "@/lib/vocabulary";

type VocabularyEntryProps = {
  entry: Entry;
  labels: VocabularyLabels;
  onEdit: () => void;
  onDelete: () => Promise<void>;
};

/** A line of the dictionary or the snippets. A word without a misheard form shows a dash. */
export function VocabularyEntry({ entry, labels, onEdit, onDelete }: VocabularyEntryProps) {
  const alone = entry.said === "" || entry.said === entry.written;
  const cell = (field: "said" | "written") => {
    if (field === "said" && alone) {
      return (
        <p key={field} className="px-[13px] text-pencil">
          <span aria-hidden="true">—</span>
          <span className="sr-only">Nothing else</span>
        </p>
      );
    }
    const text = entry[field];
    return (
      <p
        key={field}
        className={`line-clamp-3 min-w-0 px-[13px] break-words whitespace-pre-wrap select-text ${
          field === "said" && !labels.writtenFirst ? "text-pencil" : ""
        }`}
      >
        {text}
      </p>
    );
  };
  const [first, second] = order(labels);
  return (
    <div className={`${columns} group items-baseline py-2.5 pr-3 pl-4 hover:bg-wash/70`}>
      {cell(first)}
      <Arrow labels={labels} className={`translate-y-0.5 ${alone ? "opacity-0" : ""}`} />
      {cell(second)}
      <div className={`-my-1 justify-self-end ${rowActions}`}>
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
