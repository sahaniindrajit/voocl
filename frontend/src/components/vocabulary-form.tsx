import { cn } from "cn";
import { ArrowRight } from "lucide-react";
import { type KeyboardEvent, type SyntheticEvent, useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { Entry } from "@/hooks/use-vocabulary";
import { messageOf } from "@/lib/report-error";
import { columnOf, type Field, hasArrow, type VocabularyLabels } from "@/lib/vocabulary";

/** The ids of the column headings, which name the fields. */
export type ColumnIds = Record<Field, string>;

/**
 * The columns of the list: an edge, the first field, the arrow (snippets
 * only), the second field, the actions and an edge. Lines take them over as a
 * subgrid, so the columns line up in the headings, the form and every line.
 */
export const columns = "grid grid-cols-[4px_minmax(0,1fr)_24px_minmax(0,1.3fr)_auto_4px] gap-x-3";

/** A line of the list, in the list's columns. */
export const line = "col-span-full grid grid-cols-subgrid";

/** The arrow from what's said to what's written. */
export function Arrow({ className = "" }: { className?: string }) {
  return (
    <ArrowRight
      className={`col-start-3 size-4 justify-self-center text-pencil ${className}`}
      aria-hidden="true"
    />
  );
}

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
    if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) save();
  };
  const field = (name: Field) => {
    const props = {
      value: values[name],
      placeholder: name === "said" ? labels.saidPlaceholder : labels.writtenPlaceholder,
      "aria-labelledby": columnIds[name],
      "aria-invalid": error !== undefined,
      "aria-describedby": `${id}-error`,
      autoFocus: name === start,
      // The second field reaches the card's inner edge, like the buttons under it.
      className: cn(
        columnOf(labels, name),
        name === start ? "" : "col-span-2",
        name === "written" && labels.multiline ? "min-h-[3.875rem]" : "",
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
      {hasArrow(labels) && <Arrow className="mt-2.5" />}
      {field(second)}
      <p
        id={`${id}-error`}
        role="alert"
        className="col-span-4 col-start-2 text-sm text-live empty:hidden"
      >
        {error}
      </p>
      {/* The buttons end at the card's inner edge, under the actions column. */}
      <div className="col-span-4 col-start-2 flex items-center justify-end gap-2">
        <span id={`${id}-hint`} className="mr-auto text-sm text-pencil">
          {missing ? labels.requiredHint : ""}
        </span>
        <Button variant="ghost" className="h-9 text-base" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" disabled={missing} aria-describedby={`${id}-hint`}>
          {editing ? "Save" : labels.add}
        </Button>
      </div>
    </form>
  );
}
