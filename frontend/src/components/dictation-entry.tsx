import { Check, ClipboardPaste, Copy, Info, Trash2 } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { DictationDetails } from "@/components/dictation-details";
import { rowStyle } from "@/components/page";
import { Button } from "@/components/ui/button";
import { DropdownMenuItem, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
import { MoreMenu } from "@/components/ui/menu-button";
import { Tooltip } from "@/components/ui/tooltip";
import { type Dictation, historyActions } from "@/hooks/use-history";
import { count, timeLabel } from "@/lib/format";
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
      className={`${rowStyle} group relative px-5 py-3.5 transition-colors focus-within:bg-wash hover:bg-wash`}
    >
      <p
        ref={textRef}
        className={`text-md whitespace-pre-wrap select-text ${text.open ? "" : "line-clamp-3"}`}
      >
        {entry.text}
      </p>
      {text.clamped && (
        <Button variant="text" className="h-6" aria-expanded={text.open} onClick={text.toggle}>
          {text.open ? "Show less" : "Show more"}
        </Button>
      )}
      <p className="mt-1 flex items-center gap-3 text-xs text-pencil">
        <time dateTime={new Date(entry.createdAt).toISOString()} className="tabular-nums">
          {time}
        </time>
        {entry.app !== "" && <AppName name={entry.app} />}
        <span>{count(entry.words, "word")}</span>
      </p>
      {open && <DictationDetails entry={entry} />}
      <div
        className={`absolute top-2.5 right-2 bg-[linear-gradient(to_right,transparent,var(--wash)_1.5rem)] pl-8 ${rowActions} ${open ? "opacity-100" : ""}`}
      >
        <Tooltip label={copied.on ? "Copied" : "Copy"}>
          <Button variant="icon" aria-label="Copy" onClick={copy}>
            {copied.on ? <Check className="text-ok" /> : <Copy />}
          </Button>
        </Tooltip>
        <Tooltip label="Paste again">
          <Button variant="icon" aria-label="Paste again" onClick={paste}>
            <ClipboardPaste />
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

/** Where it was dictated: a monogram of the app's first letter, and its name. */
function AppName({ name }: { name: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <span
        aria-hidden="true"
        className="grid size-4 place-items-center rounded-[4px] bg-ink/[0.08] text-[10px] leading-none font-semibold text-ink"
      >
        {name.slice(0, 1).toUpperCase()}
      </span>
      {name}
    </span>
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

/** Whether a text clamped to three lines is cut off, and a way to show all of it. */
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
