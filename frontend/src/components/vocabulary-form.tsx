import { type KeyboardEvent, type SyntheticEvent, useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { Entry } from "@/hooks/use-vocabulary";
import { messageOf } from "@/lib/report-error";
import { type Field, fieldsOf, type VocabularyLabels } from "@/lib/vocabulary";

type VocabularyFormProps = {
  entry: Entry;
  labels: VocabularyLabels;
  onSave: (entry: Entry) => Promise<void>;
  onCancel: () => void;
};

/**
 * Adds or changes a word or a snippet: its two fields with their names over
 * them, and Cancel and Save under them. Enter saves, Esc cancels.
 */
export function VocabularyForm({ entry, labels, onSave, onCancel }: VocabularyFormProps) {
  const id = useId();
  const [values, setValues] = useState({ said: entry.said, written: entry.written });
  const [error, setError] = useState<string>();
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
      "aria-describedby": `${id}-error`,
      autoFocus: name === (editing ? fields[0] : start),
      onChange: (e: { target: { value: string } }) => {
        setValues({ ...values, [name]: e.target.value });
      },
    };
    return (
      <div key={name} className="min-w-0">
        <label htmlFor={props.id} className="mb-1.5 block text-sm font-medium text-pencil">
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
      <div className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] items-start gap-4">
        {fields.map(field)}
      </div>
      <p id={`${id}-error`} role="alert" className="mt-2.5 text-sm text-live empty:hidden">
        {error}
      </p>
      <div className="mt-4 flex items-center justify-end gap-2">
        <span id={`${id}-hint`} className="mr-auto text-sm text-pencil">
          {missing
            ? labels.requiredHint
            : labels.multiline
              ? `Enter ${editing ? "saves" : "adds"} · Shift+Enter for a new line`
              : ""}
        </span>
        <Button variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" aria-disabled={missing || undefined} aria-describedby={`${id}-hint`}>
          {editing ? "Save" : labels.add}
        </Button>
      </div>
    </form>
  );
}
