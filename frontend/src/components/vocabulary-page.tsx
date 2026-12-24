import { PlusIcon } from "@phosphor-icons/react";
import { cn } from "cn";
import { type ReactNode, useState } from "react";
import { LoadError } from "@/components/load-error";
import { card, Page } from "@/components/page";
import { Button } from "@/components/ui/button";
import { VocabularyForm } from "@/components/vocabulary-form";
import type { Entry, useVocabulary } from "@/hooks/use-vocabulary";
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
  /** Drawn while the list is empty; add opens the form, with what's said filled in if given. */
  none: (add: (said?: string) => void) => ReactNode;
  /** One muted line under the list on how it works, given its lines. */
  note: (entries: Entry[]) => string;
  vocabulary: ReturnType<typeof useVocabulary>;
  view: EntryView;
  /** The headings of the columns, over a list that's a table. Without them it's a grid of cards. */
  headings?: ReactNode;
};

/**
 * A list of what's said and what's written instead. The button next to the
 * title opens a form over the list and hides while it's open; Esc or Cancel
 * closes it.
 */
export function VocabularyPage({
  title,
  intro,
  labels,
  none,
  note,
  vocabulary,
  view: View,
  headings,
}: VocabularyPageProps) {
  const [editing, setEditing] = useState(0);
  const [adding, setAdding] = useState<Entry>();
  const [added, setAdded] = useState(0); // a new key empties the form
  const entries = vocabulary.entries;
  const table = headings !== undefined;

  const add = (said = "") => {
    setAdding({ id: 0, said, written: "" });
    setEditing(0);
  };
  const open = adding !== undefined;

  const items = entries?.map((entry) => (
    <li
      key={entry.id}
      className={
        editing === entry.id
          ? table
            ? "border-rule bg-tint not-first:border-t"
            : cn(card, "col-span-full border-leaf")
          : table
            ? "border-rule not-first:border-t"
            : "min-w-0"
      }
    >
      {editing === entry.id ? (
        <VocabularyForm
          entry={entry}
          labels={labels}
          onSave={async (changed) => {
            await vocabulary.save(changed);
            setEditing(0);
          }}
          onCancel={() => {
            setEditing(0);
          }}
        />
      ) : (
        <View
          entry={entry}
          onEdit={() => {
            setEditing(entry.id);
            setAdding(undefined);
          }}
          onDelete={() => vocabulary.remove(entry.id)}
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
          aria-expanded={open}
          className={`h-9 ${open ? "invisible" : ""}`}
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
      {vocabulary.error !== undefined && <LoadError message={vocabulary.error} />}
      {adding !== undefined && (
        <div className={cn(card, "mb-4 border-leaf")}>
          <VocabularyForm
            key={added}
            entry={adding}
            labels={labels}
            onSave={async (entry) => {
              await vocabulary.save(entry);
              add();
              setAdded(added + 1);
            }}
            onCancel={() => {
              setAdding(undefined);
            }}
          />
        </div>
      )}
      <section aria-label={title}>
        {entries?.length === 0 && !open && none(add)}
        {items !== undefined && items.length > 0 && (
          <>
            <p className="mb-3 text-sm font-medium text-pencil tabular-nums">
              {items.length.toLocaleString()} {items.length === 1 ? "entry" : "entries"}
            </p>
            {table ? (
              <div className={`${card} overflow-hidden`}>
                {headings}
                <ul>{items}</ul>
              </div>
            ) : (
              <ul className="grid grid-cols-1 gap-4 @2xl:grid-cols-2 @5xl:grid-cols-3">{items}</ul>
            )}
          </>
        )}
      </section>
      {entries !== undefined && <p className="mt-4 text-sm text-pencil">{note(entries)}</p>}
    </Page>
  );
}
