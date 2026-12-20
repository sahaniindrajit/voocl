import { useState } from "react";
import { toast } from "sonner";
import { DictationDetails } from "@/components/dictation-details";
import { Row } from "@/components/page";
import { Button } from "@/components/ui/button";
import { type Dictation, historyActions } from "@/hooks/use-history";
import { timeLabel } from "@/lib/format";
import { reportError } from "@/lib/report-error";

/** A dictation in the history. Its actions appear in the margin. */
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
    <article aria-label={`Dictation at ${time}`} className="group">
      <Row
        className="py-2"
        margin={
          <div className="flex items-center justify-end gap-3">
            <div
              className={`flex gap-3 group-focus-within:opacity-100 group-hover:opacity-100 ${open ? "" : "opacity-0"}`}
            >
              <Button variant="quiet" onClick={copy}>
                Copy
              </Button>
              <Button variant="quiet" onClick={paste}>
                Paste
              </Button>
              <Button
                variant="quiet"
                aria-expanded={open}
                onClick={() => {
                  setOpen(!open);
                }}
              >
                {open ? "Less" : "More"}
              </Button>
            </div>
            <time
              dateTime={new Date(entry.createdAt).toISOString()}
              className="leading-6 whitespace-nowrap text-pencil tabular-nums"
            >
              {time}
            </time>
          </div>
        }
      >
        <p className="whitespace-pre-wrap select-text">{entry.text}</p>
        {open && <DictationDetails entry={entry} />}
      </Row>
    </article>
  );
}
