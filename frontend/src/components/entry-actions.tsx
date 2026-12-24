import { PencilSimpleIcon, TrashIcon } from "@phosphor-icons/react";
import { RowActions } from "@/components/row-actions";
import { Button } from "@/components/ui/button";
import { Tooltip } from "@/components/ui/tooltip";
import { reportError } from "@/lib/report-error";

type EntryActionsProps = {
  id: number;
  /** What's edited or deleted, for screen readers. */
  name: string;
  onEdit: () => void;
  onDelete: () => Promise<void>;
  className?: string;
};

/** Edit and Delete at the right edge of a word or a snippet. */
export function EntryActions({ id, name, onEdit, onDelete, className }: EntryActionsProps) {
  return (
    <RowActions className={className ?? ""}>
      <Tooltip label="Edit">
        <Button variant="icon" data-edit={id} aria-label={`Edit ${name}`} onClick={onEdit}>
          <PencilSimpleIcon />
        </Button>
      </Tooltip>
      <Tooltip label="Delete">
        <Button
          variant="icon"
          className="enabled:hover:bg-live-tint enabled:hover:text-live"
          aria-label={`Delete ${name}`}
          onClick={() => {
            onDelete().catch(reportError);
          }}
        >
          <TrashIcon />
        </Button>
      </Tooltip>
    </RowActions>
  );
}
