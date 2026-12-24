import { CheckIcon } from "@phosphor-icons/react";
import { type KeyboardEvent, type SyntheticEvent, useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { Entry } from "@/hooks/use-vocabulary";
import { messageOf } from "@/lib/report-error";
import { type Field, fieldsOf, type VocabularyLabels } from "@/lib/vocabulary";

/** What's in the fields. */
export type Draft = Pick<Entry, "said" | "written">;

type VocabularyFormProps = {
  entry: Entry;
  /** What was typed before the form was closed, to go on from. */
  draft?: Draft;
  /** What this form just added: said on its last line until something is typed. */
  added?: string;
  labels: VocabularyLabels;
  onSave: (entry: Entry) => Promise<void>;
  /** Told what's typed as it changes, or nothing while it's as it was. */
  onType: (draft?: Draft) => void;
  onCancel: () => void;
};

/**
 * Adds or changes a word or a snippet: its two fields with their names over
 * them, and Cancel and Save under them. Enter saves, Esc cancels.
 */
export function VocabularyForm({
  entry,
  draft,
  added,
  labels,
  onSave,
  onType,
  onCancel,
}: VocabularyFormProps) {
  const id = useId();
  const [values, setValues] = useState<Draft>({
    said: draft?.said ?? entry.said,
    written: draft?.written ?? entry.written,
  });
  const [error, setError] = useState<string>();
  const untouched = values.said === entry.said && values.written === entry.written;
  const missing = labels.required.some((f) => values[f].trim() === "");
  const editing = entry.id !== 0;
  const fields = fieldsOf(labels);
  // The first field that's still empty, such as the text of a suggested snippet.
  const start = fields.find((f) => entry[f] === "") ?? fields[0];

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
      id: `${id}-${name}`,
      value: values[name],
      placeholder: name === "said" ? labels.saidPlaceholder : labels.writtenPlaceholder,
      "aria-invalid": error !== undefined,
      "aria-describedby": `${id}-error ${id}-hint`,
      "aria-required": labels.required.includes(name),
      autoFocus: name === (editing ? fields[0] : start),
      onChange: (e: { target: { value: string } }) => {
        const next = { ...values, [name]: e.target.value };
        setValues(next);
        onType(next.said === entry.said && next.written === entry.written ? undefined : next);
      },
    };
    return (
      <div key={name} className="min-w-0">
        <label
          htmlFor={props.id} // In the dictionary's table, the columns' headings say it already.
          className={
            editing && !labels.multiline
              ? "sr-only"
              : "mb-1.5 block text-sm font-medium text-pencil"
          }
        >
          {labels[name]}
        </label>
        {name === "written" && labels.multiline ? (
          // Starts at three lines, so it's plainly a field that takes several.
          <Textarea {...props} className="min-h-19 py-1.5" />
        ) : (
          <Input {...props} className="h-9" />
        )}
      </div>
    );
  };

  return (
    <form
      onSubmit={submit}
      onKeyDown={onKeyDown}
      aria-label={editing ? `Change ${entry[labels.first]}` : labels.add}
      className="animate-reveal px-5 pt-4 pb-4"
    >
      <div
        // The dictionary's are its table's columns, so the fields stand where the words do.
        className={
          labels.multiline && editing
            ? // In the place of its card, so the others stay where they are.
              "grid gap-3"
            : labels.multiline
              ? "grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] items-start gap-4"
              : "grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_4rem] items-start gap-x-4 *:last:col-span-2"
        }
      >
        {fields.map(field)}
      </div>
      <p id={`${id}-error`} role="alert" className="mt-2.5 text-sm text-live empty:hidden">
        {error}
      </p>
      <div className="mt-4 flex items-center justify-end gap-2">
        <span id={`${id}-hint`} role="status" className="mr-auto min-w-0 text-sm text-pencil">
          {added !== undefined && untouched ? (
            <span className="flex animate-pop items-center gap-1.5 font-medium text-ok">
              <CheckIcon className="size-4 shrink-0" weight="bold" aria-hidden="true" />
              <span className="truncate">Added “{added}”</span>
            </span>
          ) : missing ? (
            labels.requiredHint
          ) : labels.multiline ? (
            `Enter ${editing ? "saves" : "adds"} · Shift+Enter for a new line`
          ) : (
            "Separate several with commas"
          )}
        </span>
        <Button variant="ghost" size="md" onClick={onCancel}>
          {added !== undefined && untouched ? "Done" : "Cancel"}
        </Button>
        <Button
          type="submit"
          size="md"
          aria-disabled={missing || undefined}
          aria-describedby={`${id}-hint`}
        >
          {editing ? "Save" : labels.add}
        </Button>
      </div>
    </form>
  );
}
