import { cn } from "cn";
import { type KeyboardEvent, type SyntheticEvent, useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { Entry } from "@/hooks/use-vocabulary";
import { messageOf } from "@/lib/report-error";
import { columnOf, type Field, type VocabularyLabels } from "@/lib/vocabulary";

/** The ids of the column headings, which name the fields. */
export type ColumnIds = Record<Field, string>;

/**
 * The columns of the list: an edge, the first field, the second field, 72 px
 * kept for the actions on every line, and an edge, 20 px in from the card like
 * its other rows. Lines take them over as a subgrid, so the columns line up in
 * the headings, the form and every line.
 */
export const columns = "grid grid-cols-[8px_minmax(0,1fr)_minmax(0,1.3fr)_4.5rem_8px] gap-x-3";

/** A line of the list, in the list's columns. */
export const line = "col-span-full grid grid-cols-subgrid";

type VocabularyFormProps = {
  entry: Entry;
  labels: VocabularyLabels;
  columnIds: ColumnIds;
  onSave: (entry: Entry) => Promise<void>;
  onCancel: () => void;
};

/** Adds or changes a line of the dictionary or the snippets, in the list's columns. */
export function VocabularyForm({
  entry,
  labels,
  columnIds,
  onSave,
  onCancel,
}: VocabularyFormProps) {
  const id = useId();
  const [values, setValues] = useState({ said: entry.said, written: entry.written });
  const [error, setError] = useState<string>();
  const missing = labels.required.some((f) => values[f].trim() === "");
  const editing = entry.id !== 0;
  // The field to start in: the first column's.
  const start = labels.first;
  const second: Field = start === "said" ? "written" : "said";

  const save = () => {
    if (missing) return;
    setError(undefined);
    onSave({ id: entry.id, ...values }).catch((e: unknown) => {
      setError(messageOf(e));
    });
  };
  const submit = (e: SyntheticEvent) => {
    e.preventDefault();
    save();
  };
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === "Escape") onCancel();
    // Enter saves, in either field; Shift+Enter starts a new line in the text.
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      save();
    }
  };
  const field = (name: Field) => {
    const props = {
      value: values[name],
      placeholder: name === "said" ? labels.saidPlaceholder : labels.writtenPlaceholder,
      "aria-labelledby": columnIds[name],
      "aria-invalid": error !== undefined,
      "aria-describedby": `${id}-error`,
      autoFocus: name === start,
      className: cn(
        columnOf(labels, name),
        // The second field reaches the card's inner edge, as the buttons under it do.
        name === second && "col-span-2",
        // One line for what's said; the text field starts at two lines, so it's plainly one that
        // takes several, and grows with its text up to six.
        "h-8 text-md",
        name === "written" && labels.multiline ? "h-auto max-h-[8.25rem] min-h-[3.25rem]" : "",
      ),
      onChange: (e: { target: { value: string } }) => {
        setValues({ ...values, [name]: e.target.value });
      },
    };
    return name === "written" && labels.multiline ? (
      <Textarea key={name} {...props} />
    ) : (
      <Input key={name} {...props} />
    );
  };

  return (
    <form
      onSubmit={submit}
      onKeyDown={onKeyDown}
      aria-label={editing ? `Change ${entry.written}` : labels.add}
      className={`${line} items-start gap-y-3 bg-leaf/[0.035] py-3`}
    >
      {field(start)}
      {field(second)}
      <p
        id={`${id}-error`}
        role="alert"
        className="col-span-3 col-start-2 text-sm text-live empty:hidden"
      >
        {error}
      </p>
      {/* The buttons end at the card's inner edge, under the actions column. */}
      <div className="col-span-3 col-start-2 flex items-center justify-end gap-2">
        <span id={`${id}-hint`} className="mr-auto text-sm text-pencil">
          {missing
            ? labels.requiredHint
            : labels.multiline
              ? `Enter ${editing ? "saves" : "adds"} · Shift+Enter for a new line`
              : ""}
        </span>
        <Button variant="ghost" className="text-md" onClick={onCancel}>
          Cancel
        </Button>
        <Button
          type="submit"
          size="sm"
          aria-disabled={missing || undefined}
          aria-describedby={`${id}-hint`}
        >
          {editing ? "Save" : labels.add}
        </Button>
      </div>
    </form>
  );
}
