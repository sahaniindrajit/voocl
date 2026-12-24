import { InfoIcon, PlusIcon } from "@phosphor-icons/react";
import { cn } from "cn";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { LoadError } from "@/components/load-error";
import { card, Page } from "@/components/page";
import { Button } from "@/components/ui/button";
import { type Draft, VocabularyForm } from "@/components/vocabulary-form";
import { useFocusLater } from "@/hooks/use-focus-later";
import { useKeptForms } from "@/hooks/use-kept-forms";
import type { Entry, useVocabulary } from "@/hooks/use-vocabulary";
import { undoToast } from "@/lib/undo-toast";
import type { VocabularyLabels } from "@/lib/vocabulary";

/** What a list draws an entry with. */
export type EntryView = (props: {
  entry: Entry;
  onEdit: () => void;
  onDelete: () => Promise<void>;
}) => ReactNode;

type VocabularyPageProps = {
  title: string;
  intro: string;
  labels: VocabularyLabels;
  /** Drawn while the list is empty; onAdd opens the form, with what's said filled in if given. */
  none: (props: { onAdd: (said?: string) => void }) => ReactNode;
  /** One muted line under the list on how it works, given its lines. */
  note: (entries: Entry[]) => string;
  vocabulary: ReturnType<typeof useVocabulary>;
  view: EntryView;
  /** The headings of the columns, over a list that's a table. Without them it's a grid of cards. */
  headings?: ReactNode;
  /** Over the list, one of its entries at work, if one shows it. */
  shows?: (entries: Entry[]) => ReactNode;
};

/**
 * A list of what's said and what's written instead. The button next to the
 * title opens a form over the list and hides while it's open; Esc or Cancel
 * closes it. Nothing typed is lost: a form that closes another way offers it
 * back, and one that's left for another page is open again on the way back.
 */
export function VocabularyPage({
  title,
  intro,
  labels,
  none: None,
  note,
  vocabulary,
  view: View,
  headings,
  shows,
}: VocabularyPageProps) {
  const kept = useKeptForms();
  const [before] = useState(() => kept.get(title));
  const [editing, setEditing] = useState(before?.entry.id ?? 0);
  const [adding, setAdding] = useState(before?.entry.id === 0 ? before.entry : undefined);
  // How many were added since the form opened, and the last one: a new key empties the form.
  const [added, setAdded] = useState<{ n: number; name?: string }>({ n: 0 });
  // What was typed in a form that was closed without saving, and is open again.
  const [draft, setDraft] = useState<Draft | undefined>(before?.typed);
  // What's typed in the open form right now, if anything, and for which entry.
  const typing = useRef(before);
  useEffect(() => {
    kept.delete(title);
    return () => {
      if (typing.current !== undefined) kept.set(title, typing.current);
    };
  }, [kept, title]);
  // The message with the way back to it goes away with the page, since the form does too.
  const closed = useRef<string | number>(undefined);
  useEffect(
    () => () => {
      if (closed.current !== undefined) toast.dismiss(closed.current);
    },
    [],
  );
  const entries = vocabulary.entries;
  const table = headings !== undefined;

  const add = (said = "") => {
    close();
    setAdding({ id: 0, said, written: "" });
    setAdded({ n: added.n + 1 });
  };
  const open = adding !== undefined;
  const focusLater = useFocusLater();
  const focusEdit = (id: number) => {
    focusLater(`[data-edit="${String(id)}"]`);
  };

  /** Deletes at once, with a way back for a few seconds. */
  const remove = async (entry: Entry) => {
    const at = entries?.indexOf(entry) ?? -1;
    const next = entries?.[at + 1] ?? entries?.[at - 1];
    await vocabulary.remove(entry.id);
    if (next === undefined) focusLater("[data-add]");
    else focusEdit(next.id);
    const name = entry[labels.first];
    undoToast(
      `Deleted “${name}”`,
      () => vocabulary.save({ ...entry, id: 0 }),
      // It has a new ID.
      () =>
        [...document.querySelectorAll<HTMLElement>("[data-edit]")].find(
          (el) => el.getAttribute("aria-label") === `Edit ${name}`,
        ),
    );
  };

  /** Closes the open form; what was typed in it can be brought back for a few seconds. */
  function close() {
    const left = typing.current;
    typing.current = undefined;
    setAdding(undefined);
    setEditing(0);
    setDraft(undefined);
    if (left === undefined) return;
    const { entry, typed } = left;
    closed.current = undoToast(
      entry.id === 0 ? `${labels.one} not added` : "Changes not saved",
      () => {
        // What's been typed in another form since is offered back in turn.
        close();
        setDraft(typed);
        typing.current = left;
        if (entry.id === 0) setAdding(entry);
        else setEditing(entry.id);
        return Promise.resolve();
      },
      () => document.querySelector<HTMLElement>("main form input, main form textarea"),
      { icon: <InfoIcon className="size-5" aria-hidden="true" /> },
    );
  }
  const type = (entry: Entry, typed?: Draft) => {
    typing.current = typed === undefined ? undefined : { entry, typed };
  };
  /** Closes the form after it saved: nothing in it is left to bring back. */
  const saved = () => {
    typing.current = undefined;
    close();
  };

  const items = entries?.map((entry) => (
    <li
      key={entry.id}
      className={cn(
        table ? "border-rule not-first:border-t" : "min-w-0",
        editing === entry.id && (table ? "bg-tint" : [card, "border-leaf"]),
        added.name === entry[labels.first] && (table ? "animate-fresh" : "*:animate-fresh"),
      )}
    >
      {editing === entry.id ? (
        <VocabularyForm
          entry={entry}
          draft={draft}
          labels={labels}
          onSave={async (changed) => {
            await vocabulary.save(changed);
            saved();
            focusEdit(entry.id);
          }}
          onType={(typed) => {
            type(entry, typed);
          }}
          onCancel={() => {
            close();
            focusEdit(entry.id);
          }}
        />
      ) : (
        <View
          entry={entry}
          onEdit={() => {
            close();
            setEditing(entry.id);
          }}
          onDelete={() => remove(entry)}
        />
      )}
    </li>
  ));

  return (
    <Page
      title={title}
      intro={intro}
      tools={
        // While the form is open, its own button adds: this one steps aside.
        <Button
          data-add=""
          aria-expanded={open}
          size="md"
          className={open ? "invisible" : ""}
          aria-hidden={open || undefined}
          inert={open}
          onClick={() => {
            add();
          }}
        >
          <PlusIcon weight="bold" />
          {labels.add}
        </Button>
      }
    >
      {vocabulary.error !== undefined && (
        <LoadError message={vocabulary.error} onRetry={vocabulary.retry} />
      )}
      {entries !== undefined && !open && shows?.(entries)}
      {adding !== undefined && (
        <div className={cn(card, "mb-4 border-leaf")}>
          <VocabularyForm
            key={added.n}
            entry={adding}
            draft={draft}
            added={added.name}
            labels={labels}
            onSave={async (entry) => {
              await vocabulary.save(entry);
              saved();
              add();
              setAdded({ n: added.n + 1, name: entry[labels.first].trim() });
            }}
            onType={(typed) => {
              type(adding, typed);
            }}
            onCancel={() => {
              close();
              focusLater("[data-add]");
            }}
          />
        </div>
      )}
      <section aria-label={title}>
        {entries?.length === 0 && !open && <None onAdd={add} />}
        {items !== undefined && items.length > 0 && (
          <>
            <p className="mb-3 text-sm font-medium text-pencil tabular-nums">
              {items.length.toLocaleString()}{" "}
              {items.length === 1 ? labels.one.toLowerCase() : labels.many}
            </p>
            {table ? (
              <div className={`${card} overflow-hidden`}>
                {headings}
                <ul>{items}</ul>
              </div>
            ) : (
              // The one that's being changed grows; the one next to it doesn't.
              <ul className="grid grid-cols-1 items-start gap-4 @2xl:grid-cols-2 @5xl:grid-cols-3">
                {items}
              </ul>
            )}
          </>
        )}
      </section>
      {entries !== undefined && <p className="mt-4 text-sm text-pencil">{note(entries)}</p>}
    </Page>
  );
}
