import { ClipboardPaste, Copy, Info } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { DictationDetails } from "@/components/dictation-details";
import { rowStyle } from "@/components/page";
import { Button } from "@/components/ui/button";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { MoreMenu } from "@/components/ui/menu-button";
import { Tooltip } from "@/components/ui/tooltip";
import { type Dictation, historyActions } from "@/hooks/use-history";
import { count, timeLabel } from "@/lib/format";
import { reportError } from "@/lib/report-error";

/** Actions on a row: hidden until it's pointed at or reached with the keyboard. */
export const rowActions =
  "flex shrink-0 self-start opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100 has-[[data-state=open]]:opacity-100";

/** A dictation in the history: its text, when and where, and actions on hover. */
export function DictationEntry({ entry }: { entry: Dictation }) {
  const [open, setOpen] = useState(false);
  const time = timeLabel(entry.createdAt);

  const copy = () => {
    historyActions.copy(entry.id).then(() => toast("Copied."), reportError);
  };
  const paste = () => {
    historyActions.paste(entry.id).catch(reportError);
  };

  return (
    <article
      aria-label={`Dictation at ${time}`}
      className={`${rowStyle} group grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 py-3.5 pr-3 pl-5 transition-colors hover:bg-wash/70`}
    >
      <div className="min-w-0">
        <p className="whitespace-pre-wrap select-text">{entry.text}</p>
        <p className="mt-0.5 text-sm text-pencil">
          <time dateTime={new Date(entry.createdAt).toISOString()} className="tabular-nums">
            {time}
          </time>
          {entry.app === "" ? "" : ` · ${entry.app}`} · {count(entry.words, "word")}
        </p>
        {open && <DictationDetails entry={entry} />}
      </div>
      <div className={`-my-1 ${rowActions} ${open ? "opacity-100" : ""}`}>
        <Tooltip label="Copy">
          <Button variant="icon" aria-label="Copy" onClick={copy}>
            <Copy />
          </Button>
        </Tooltip>
        <MoreMenu label={`More for the dictation at ${time}`}>
          <DropdownMenuItem onSelect={paste}>
            <ClipboardPaste />
            Paste again
          </DropdownMenuItem>
          <DropdownMenuItem
            onSelect={() => {
              setOpen(!open);
            }}
          >
            <Info />
            {open ? "Hide details" : "Details"}
          </DropdownMenuItem>
        </MoreMenu>
      </div>
    </article>
  );
}
