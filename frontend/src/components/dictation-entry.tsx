import { ChevronDown, ClipboardPaste, Copy } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { DictationDetails } from "@/components/dictation-details";
import { rowStyle } from "@/components/page";
import { Button } from "@/components/ui/button";
import { type Dictation, historyActions } from "@/hooks/use-history";
import { count, timeLabel } from "@/lib/format";
import { reportError } from "@/lib/report-error";

/** A dictation in the history: its time, its text, and actions on hover. */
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
      className={`${rowStyle} group grid grid-cols-[4.5rem_minmax(0,1fr)_auto] items-baseline gap-x-4 py-3.5 pr-3 pl-5 transition-colors hover:bg-wash/70`}
    >
      <time
        dateTime={new Date(entry.createdAt).toISOString()}
        className="text-sm whitespace-nowrap text-pencil tabular-nums"
      >
        {time}
      </time>
      <div className="min-w-0">
        <p className="whitespace-pre-wrap select-text">{entry.text}</p>
        <p className="mt-0.5 text-sm text-pencil">
          {entry.app === "" ? "" : `${entry.app} · `}
          {count(entry.words, "word")}
        </p>
        {open && <DictationDetails entry={entry} />}
      </div>
      <div
        className={`-my-1 flex self-start transition-opacity group-focus-within:opacity-100 group-hover:opacity-100 ${open ? "" : "opacity-40"}`}
      >
        <Button variant="icon" aria-label="Copy" title="Copy" onClick={copy}>
          <Copy />
        </Button>
        <Button variant="icon" aria-label="Paste" title="Paste again" onClick={paste}>
          <ClipboardPaste />
        </Button>
        <Button
          variant="icon"
          aria-label={open ? "Less" : "More"}
          title={open ? "Hide details" : "Details"}
          aria-expanded={open}
          onClick={() => {
            setOpen(!open);
          }}
        >
          <ChevronDown className={`transition-transform ${open ? "rotate-180" : ""}`} />
        </Button>
      </div>
    </article>
  );
}
