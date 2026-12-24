import { Check, ChevronDown, ClipboardPaste, Copy, Info, Trash2 } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { DictationDetails } from "@/components/dictation-details";
import { rowStyle } from "@/components/page";
import { ActionPill, pillButton } from "@/components/row-actions";
import { Button } from "@/components/ui/button";
import { DropdownMenuItem, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
import { MoreMenu } from "@/components/ui/menu-button";
import { Tooltip } from "@/components/ui/tooltip";
import { type Dictation, historyActions } from "@/hooks/use-history";
import { count, previewText, timeLabel } from "@/lib/format";
import { reportError } from "@/lib/report-error";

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
      className={`${rowStyle} group px-5 py-3.5 transition-colors focus-within:bg-row-hover hover:bg-row-hover has-[[data-state=open]]:bg-row-hover ${open ? "bg-row-hover" : ""}`}
    >
      {/*
       * The text and its line, the whole width; the actions, centered on both, lie over their
       * right edge only while shown, on the hover fill the text fades into.
       */}
      <div className="relative">
        {/* Closed, at most two lines, with its own line breaks but no blank lines; open, all of it. */}
        <p
          ref={textRef}
          className={`text-md select-text ${text.open ? "whitespace-pre-wrap" : "line-clamp-2 whitespace-pre-line"}`}
        >
          {text.open ? entry.text : previewText(entry.text)}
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
        <ActionPill shown={open}>
          {copied.on ? (
            <span className="flex h-8 items-center gap-1.5 px-2 text-sm font-medium text-ok">
              <Check className="size-4" aria-hidden="true" />
              Copied
            </span>
          ) : (
            <Tooltip label="Copy">
              <Button variant="icon" className={pillButton} aria-label="Copy" onClick={copy}>
                <Copy />
              </Button>
            </Tooltip>
          )}
          <Tooltip label="Paste again">
            <Button variant="icon" className={pillButton} aria-label="Paste again" onClick={paste}>
              <ClipboardPaste />
            </Button>
          </Tooltip>
          <MoreMenu label={`More for the dictation at ${time}`} className={pillButton}>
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
        </ActionPill>
      </div>
      {open && <DictationDetails entry={entry} />}
      <span role="status" className="sr-only">
        {copied.on ? "Copied" : ""}
      </span>
    </article>
  );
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
    const measure = () => {
      setClamped(el.scrollHeight > el.clientHeight + 1);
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
