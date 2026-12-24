import {
  CaretDownIcon,
  CheckIcon,
  ClipboardTextIcon,
  CopyIcon,
  InfoIcon,
  TextStrikethroughIcon,
  TrashIcon,
} from "@phosphor-icons/react";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { AppIcon } from "@/components/app-icon";
import { DictationDetails } from "@/components/dictation-details";
import { rowStyle } from "@/components/page";
import { RowActions } from "@/components/row-actions";
import { Button } from "@/components/ui/button";
import { DropdownMenuItem, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
import { MoreMenu } from "@/components/ui/menu-button";
import { Tooltip } from "@/components/ui/tooltip";
import { type Dictation, historyActions } from "@/hooks/use-history";
import { Style } from "@/hooks/use-settings";
import { appName } from "@/lib/apps";
import { count, previewText, timeLabel } from "@/lib/format";
import { reportError } from "@/lib/report-error";
import { wordsCut } from "@/lib/strike";

/** How long the check stays after copying. */
const copiedFor = 1200;

/**
 * A dictation in the history: when, into which app, its text and how many
 * words cleanup cut, which shows them struck through; actions on its right.
 */
export function DictationEntry({ entry }: { entry: Dictation }) {
  const [open, setOpen] = useState(false);
  const time = timeLabel(entry.createdAt);
  const copied = useCopied();
  const [textRef, text] = useClamp(entry.text);
  const cut = useMemo(
    () => (entry.style === Style.StyleEdit ? 0 : wordsCut(entry.raw, entry.text)),
    [entry],
  );

  const copy = () => {
    historyActions.copy(entry.id).then(copied.show, reportError);
  };
  const paste = () => {
    historyActions.paste(entry.id).catch(reportError);
  };
  const toggle = () => {
    setOpen(!open);
  };

  return (
    <article
      aria-label={`Dictation at ${time}`}
      className={`${rowStyle} group flex gap-3.5 px-5 py-4 transition-colors hover:bg-hover ${open ? "bg-hover" : ""}`}
    >
      <Tooltip label={entry.app === "" ? "App not known" : entry.app}>
        <span className="mt-0.5 h-fit">
          <AppIcon name={entry.app} className="size-8" />
        </span>
      </Tooltip>
      <div className="min-w-0 flex-1">
        <div className="flex min-h-5 flex-wrap items-center gap-x-2 text-sm text-pencil">
          {entry.app !== "" && (
            <span className="max-w-[24ch] truncate font-semibold text-ink">
              {appName(entry.app)}
            </span>
          )}
          <time dateTime={new Date(entry.createdAt).toISOString()} className="tabular-nums">
            {time}
          </time>
        </div>
        {/* Closed, at most two lines, with its own line breaks but no blank lines; open, all of it. */}
        <p
          ref={textRef}
          className={`mt-0.5 max-w-[78ch] text-base select-text ${text.open ? "whitespace-pre-wrap" : "line-clamp-2 whitespace-pre-line"}`}
        >
          {text.open ? entry.text : previewText(entry.text)}
        </p>
        <div className="mt-1.5 flex min-h-5 flex-wrap items-center gap-x-3 text-sm text-pencil">
          <span className="tabular-nums">{count(entry.words, "word")}</span>
          {cut > 0 && (
            <button
              type="button"
              aria-expanded={open}
              onClick={toggle}
              className="flex items-center gap-1 rounded-sm font-medium text-ok underline-offset-4 hover:underline"
            >
              <TextStrikethroughIcon className="size-3.5" weight="bold" aria-hidden="true" />
              {count(cut, "word")} cut
            </button>
          )}
          {text.clamped && (
            <button
              type="button"
              aria-expanded={text.open}
              onClick={text.toggle}
              className="flex items-center gap-1 rounded-sm font-medium text-pencil underline-offset-4 transition-colors hover:text-ink hover:underline"
            >
              {text.open ? "Show less" : "Show more"}
              <CaretDownIcon
                className={`size-3 transition-transform ${text.open ? "rotate-180" : ""}`}
                weight="bold"
                aria-hidden="true"
              />
            </button>
          )}
        </div>
        {open && <DictationDetails entry={entry} />}
      </div>
      <RowActions className="-mr-2 h-8">
        {copied.on ? (
          <span className="flex h-8 animate-pop items-center gap-1 px-2 text-sm font-semibold text-ok">
            <CheckIcon className="size-4" weight="bold" aria-hidden="true" />
            Copied
          </span>
        ) : (
          <Tooltip label="Copy">
            <Button variant="icon" aria-label="Copy" onClick={copy}>
              <CopyIcon />
            </Button>
          </Tooltip>
        )}
        <Tooltip label="Paste again">
          <Button variant="icon" aria-label="Paste again" onClick={paste}>
            <ClipboardTextIcon />
          </Button>
        </Tooltip>
        <MoreMenu label={`More for the dictation at ${time}`}>
          <DropdownMenuItem onSelect={toggle}>
            <InfoIcon />
            {open ? "Hide details" : "Details"}
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            destructive
            onSelect={() => {
              historyActions.remove(entry.id).catch(reportError);
            }}
          >
            <TrashIcon />
            Delete
          </DropdownMenuItem>
        </MoreMenu>
      </RowActions>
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
