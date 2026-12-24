import {
  CaretDownIcon,
  CheckIcon,
  ClipboardTextIcon,
  CopyIcon,
  InfoIcon,
  TrashIcon,
} from "@phosphor-icons/react";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { AppIcon } from "@/components/app-icon";
import { DictationDetails } from "@/components/dictation-details";
import { Marked } from "@/components/marked";
import { rowStyle } from "@/components/page";
import { RowActions } from "@/components/row-actions";
import { StruckWords } from "@/components/struck";
import { Button } from "@/components/ui/button";
import { DropdownMenuItem, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
import { MoreMenu } from "@/components/ui/menu-button";
import { Tooltip } from "@/components/ui/tooltip";
import { type Dictation, historyActions } from "@/hooks/use-history";
import { Style } from "@/hooks/use-settings";
import { appName } from "@/lib/apps";
import { count, fontFor, previewText, timeLabel } from "@/lib/format";
import { reportError } from "@/lib/report-error";
import { startNear } from "@/lib/marks";
import { undoToast } from "@/lib/undo-toast";
import { withCuts, wordsCut } from "@/lib/strike";

/** From this many characters, the newest dictation is set smaller, so it doesn't fill the page. */
const longText = 180;

/** How long the check stays after copying. */
const copiedFor = 1200;

type DictationEntryProps = {
  entry: Dictation;
  /** The newest one leads the history: larger, with what cleanup cut in its text and a copy button with a name. */
  newest?: boolean;
  /** It just landed: the lines through what was cut are drawn as you watch. */
  fresh?: boolean;
  /** What the history is searched for, marked in it. */
  search?: string;
};

/**
 * A dictation in the history: into which app, when, how many words and how
 * many cleanup cut, on one line with its actions, then its text.
 */
export function DictationEntry({
  entry,
  newest = false,
  fresh = false,
  search = "",
}: DictationEntryProps) {
  const ref = useRef<HTMLElement>(null);
  const [open, setOpen] = useState(false);
  const time = timeLabel(entry.createdAt);
  const copied = useCopied();
  const [textRef, text] = useClamp(entry.text, search);
  const edited = entry.style === Style.StyleEdit;
  const cut = useMemo(() => (edited ? 0 : wordsCut(entry.raw, entry.text)), [entry, edited]);
  const cuts = useMemo(
    () => (newest && !edited ? withCuts(entry.raw, entry.text) : undefined),
    [entry, newest, edited],
  );

  const copy = () => {
    if (!copied.on) historyActions.copy(entry.id).then(copied.show, reportError);
  };
  const paste = () => {
    historyActions.paste(entry.id).catch(reportError);
  };
  const toggle = () => {
    setOpen(!open);
  };
  const removing = useRef(false);
  const remove = () => {
    const next = neighborOf(ref.current);
    removing.current = true;
    historyActions.remove(entry.id).then(() => {
      undoToast(
        "Dictation deleted",
        () => historyActions.restore(entry.id),
        () => menuOf(document.querySelector(`[data-entry="${String(entry.id)}"]`)),
      );
      // The menu's button is gone with the row: the keyboard goes on from the next one's.
      menuOf(next)?.focus();
    }, reportError);
  };

  return (
    <article
      ref={ref}
      data-entry={entry.id}
      aria-label={`Dictation at ${time}`}
      className={`group ${rowStyle} flex gap-3.5 px-5 py-4 transition-colors hover:bg-hover ${open ? "bg-hover" : ""}`}
    >
      <span className="mt-0.5 h-fit">
        <AppIcon name={entry.app} className="size-8" />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-start gap-3">
          <div className="mr-auto flex min-h-6 flex-wrap items-center gap-x-2.5 text-sm text-pencil">
            <span className="max-w-[24ch] truncate font-semibold text-ink">
              {entry.app === "" ? (
                "App not known"
              ) : (
                <Marked text={appName(entry.app)} search={search} />
              )}
            </span>
            <time dateTime={new Date(entry.createdAt).toISOString()}>{time}</time>
            <span>{count(entry.words, "word")}</span>
            {cut > 0 && (
              <button
                type="button"
                aria-expanded={open}
                onClick={toggle}
                className="flex h-6 items-center gap-1 rounded-sm underline-offset-4 hover:text-ink hover:underline"
              >
                {count(cut, "word")} cut
                <span className="sr-only"> from the dictation at {time}</span>
                <CaretDownIcon
                  className={`size-3 transition-transform ${open ? "rotate-180" : ""}`}
                  weight="bold"
                  aria-hidden="true"
                />
              </button>
            )}
          </div>
          <RowActions shown={newest} className="-my-1 -mr-2 h-8 [&_button]:-outline-offset-2">
            {/* The same button turns into a check, so the keyboard stays on it. */}
            {newest ? (
              <Button
                variant="secondary"
                aria-label={`Copy the dictation at ${time}`}
                aria-disabled={copied.on || undefined}
                className="mr-1 w-22"
                onClick={copy}
              >
                {copied.on ? <CheckIcon className="animate-pop" weight="bold" /> : <CopyIcon />}
                {copied.on ? "Copied" : "Copy"}
              </Button>
            ) : (
              <Tooltip label={copied.on ? "Copied" : "Copy"}>
                <Button
                  variant="icon"
                  aria-label={`Copy the dictation at ${time}`}
                  aria-disabled={copied.on || undefined}
                  className={copied.on ? "text-ink" : ""}
                  onClick={copy}
                >
                  {copied.on ? <CheckIcon className="animate-pop" weight="bold" /> : <CopyIcon />}
                </Button>
              </Tooltip>
            )}
            <MoreMenu
              label={`More for the dictation at ${time}`}
              onCloseAutoFocus={(e) => {
                // Its button goes away with the row; remove says where the focus goes.
                if (removing.current) e.preventDefault();
              }}
            >
              <DropdownMenuItem onSelect={paste}>
                <ClipboardTextIcon />
                Paste again
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={toggle}>
                <InfoIcon />
                {open ? "Hide details" : "Details"}
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem destructive onSelect={remove}>
                <TrashIcon />
                Delete
              </DropdownMenuItem>
            </MoreMenu>
          </RowActions>
        </div>
        {/* Closed, at most two lines, with its own line breaks but no blank lines; open, all of it. */}
        <p
          ref={textRef}
          className={`select-text ${fontFor(entry.text)} max-w-[72ch] ${!newest ? "text-base" : entry.text.length > longText ? "mt-1.5 text-heading" : "mt-2 text-xl leading-8 font-medium tracking-[-0.01em] [--strike-width:2px]"} ${text.open ? "whitespace-pre-wrap" : "whitespace-pre-line"} ${text.open ? "" : newest ? "line-clamp-5" : "line-clamp-2"}`}
        >
          {cuts !== undefined ? (
            <StruckWords words={cuts} draw={fresh} />
          ) : text.open ? (
            <Marked text={entry.text} search={search} />
          ) : (
            <Marked text={startNear(previewText(entry.text), search)} search={search} />
          )}
        </p>
        {text.clamped && (
          <button
            type="button"
            aria-expanded={text.open}
            onClick={text.toggle}
            className="flex h-6 items-center rounded-sm font-medium text-ink underline-offset-4 hover:underline"
          >
            {text.open ? "Show less" : "Show more"}
            <span className="sr-only"> of the dictation at {time}</span>
          </button>
        )}
        {open && <DictationDetails entry={entry} struck={cuts !== undefined} />}
      </div>
      <span role="status" className="sr-only">
        {copied.on ? "Copied" : ""}
      </span>
    </article>
  );
}

/** The button of a dictation's menu, which every one has. */
const menuOf = (article: Element | null | undefined) =>
  article?.querySelector<HTMLElement>("[aria-haspopup]");

/** The dictation after this one, or before it if it's the last. */
function neighborOf(article: HTMLElement | null): HTMLElement | undefined {
  const all = [...document.querySelectorAll<HTMLElement>("article")];
  const at = article === null ? -1 : all.indexOf(article);
  return at === -1 ? undefined : (all[at + 1] ?? all[at - 1]);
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
function useClamp(text: string, search: string) {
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
  }, [text, search, open]);
  const state = {
    clamped: clamped || open,
    open,
    toggle: () => {
      setOpen(!open);
    },
  };
  return [ref, state] as const;
}
