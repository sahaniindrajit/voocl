import { Check, ChevronDown, Copy, CornerDownLeft, Info, Trash2 } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { DictationDetails } from "@/components/dictation-details";
import { LineBreak } from "@/components/line-break";
import { rowStyle } from "@/components/page";
import { Button } from "@/components/ui/button";
import { DropdownMenuItem, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
import { MoreMenu } from "@/components/ui/menu-button";
import { Tooltip } from "@/components/ui/tooltip";
import { type Dictation, historyActions } from "@/hooks/use-history";
import { count, previewLines, timeLabel } from "@/lib/format";
import { reportError } from "@/lib/report-error";

/**
 * Actions on a row: hidden until it's pointed at or reached with the keyboard,
 * on a fade of the row's color, so the text can use the full width.
 */
export const rowActions =
  "flex shrink-0 opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100 has-[[data-state=open]]:opacity-100";

/** How long the check stays after copying. */
const copiedFor = 1200;

/** A dictation in the history: its text, when and where, and actions on hover. */
export function DictationEntry({ entry }: { entry: Dictation }) {
  const [open, setOpen] = useState(false);
  const time = timeLabel(entry.createdAt);
  const copied = useCopied();
  const [textRef, text] = useClamp(entry.text);

  const copy = () => {
    historyActions.copy(entry.id).then(copied.show, reportError);
  };
  const paste = () => {
    historyActions.paste(entry.id).catch(reportError);
  };

  return (
    <article
      aria-label={`Dictation at ${time}`}
      className={`${rowStyle} group relative px-5 py-3.5 transition-colors focus-within:bg-row-hover hover:bg-row-hover`}
    >
      {/* Closed, the text is one paragraph of at most two lines; open, it keeps its lines. */}
      <p
        ref={textRef}
        className={`text-md select-text ${text.open ? "whitespace-pre-wrap" : "line-clamp-2"}`}
      >
        {text.open ? entry.text : <Preview text={entry.text} />}
      </p>
      <div className="mt-1 flex h-5 items-center text-sm text-pencil">
        <p>
          <time dateTime={new Date(entry.createdAt).toISOString()} className="tabular-nums">
            {time}
          </time>
          {entry.app !== "" && (
            <>
              {" · "}
              <span className="font-medium text-pencil">{entry.app}</span>
            </>
          )}{" "}
          · {count(entry.words, "word")}
        </p>
        {text.clamped && (
          <button
            type="button"
            aria-expanded={text.open}
            onClick={text.toggle}
            className="-my-1 ml-3 flex h-7 items-center gap-0.5 rounded-sm px-1 font-medium text-ink/80 underline-offset-4 transition-colors hover:text-ink hover:underline"
          >
            {text.open ? "Show less" : "Show more"}
            <ChevronDown
              className={`size-3.5 transition-transform ${text.open ? "rotate-180" : ""}`}
              aria-hidden="true"
            />
          </button>
        )}
      </div>
      {open && <DictationDetails entry={entry} />}
      <div
        className={`absolute top-3 right-3 flex items-center gap-1 bg-[linear-gradient(to_right,transparent,var(--row-hover)_1.5rem)] pl-8 ${rowActions} ${open ? "opacity-100" : ""}`}
      >
        {copied.on ? (
          <span className="flex h-7 items-center gap-1.5 px-2 text-sm font-medium text-ok">
            <Check className="size-4" aria-hidden="true" />
            Copied
          </span>
        ) : (
          <Tooltip label="Copy">
            <Button variant="icon" aria-label="Copy" onClick={copy}>
              <Copy />
            </Button>
          </Tooltip>
        )}
        <Tooltip label="Paste again">
          <Button variant="icon" aria-label="Paste again" onClick={paste}>
            <CornerDownLeft />
          </Button>
        </Tooltip>
        <MoreMenu label={`More for the dictation at ${time}`}>
          <DropdownMenuItem
            onSelect={() => {
              setOpen(!open);
            }}
          >
            <Info />
            {open ? "Hide details" : "Details"}
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            destructive
            onSelect={() => {
              historyActions.remove(entry.id).catch(reportError);
            }}
          >
            <Trash2 />
            Delete
          </DropdownMenuItem>
        </MoreMenu>
      </div>
      <span role="status" className="sr-only">
        {copied.on ? "Copied" : ""}
      </span>
    </article>
  );
}

/** A text on one line, its lines apart by a quiet ↵. */
function Preview({ text }: { text: string }) {
  return previewLines(text).map((line, i) => (
    <span key={`${String(i)}-${line}`}>
      {i > 0 && <LineBreak />}
      {line}
    </span>
  ));
}

/** A check for a moment after copying. */
function useCopied() {
  const [on, setOn] = useState(false);
  useEffect(() => {
    if (!on) return;
    const timer = setTimeout(() => {
      setOn(false);
    }, copiedFor);
    return () => {
      clearTimeout(timer);
    };
  }, [on]);
  return {
    on,
    show: () => {
      setOn(true);
    },
  };
}

/** Whether a text clamped to two lines is cut off, and a way to show all of it. */
function useClamp(text: string) {
  const ref = useRef<HTMLParagraphElement>(null);
  const [clamped, setClamped] = useState(false);
  const [open, setOpen] = useState(false);
  useLayoutEffect(() => {
    const el = ref.current;
    if (el === null || open) return;
    // A text of several lines shows them only when open.
    const measure = () => {
      setClamped(el.scrollHeight > el.clientHeight + 1 || text.includes("\n"));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => {
      observer.disconnect();
    };
  }, [text, open]);
  const state = {
    clamped: clamped || open,
    open,
    toggle: () => {
      setOpen(!open);
    },
  };
  return [ref, state] as const;
}
