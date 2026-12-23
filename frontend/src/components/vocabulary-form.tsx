import { ArrowLeft, ArrowRight } from "lucide-react";
import { type KeyboardEvent, type SyntheticEvent, useId, useState } from "react";
import { rowStyle } from "@/components/page";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { Entry } from "@/hooks/use-vocabulary";
import { messageOf } from "@/lib/report-error";
import { type Field, order, type VocabularyLabels } from "@/lib/vocabulary";

/** The ids of the column headings, which name the fields. */
export type ColumnIds = Record<Field, string>;

/**
 * The columns of every line, the headings and the form alike: the first field,
 * an arrow, the second field, and the buttons. Text in a line starts where
 * the text in a field does.
 */
export const columns = "grid grid-cols-[minmax(0,1fr)_2rem_minmax(0,1.3fr)_7.5rem] gap-x-2";

/** The arrow from what's said to what's written. */
export function Arrow({ labels, className }: { labels: VocabularyLabels; className: string }) {
  const Icon = labels.writtenFirst ? ArrowLeft : ArrowRight;
  return (
    <Icon className={`size-4 justify-self-center text-pencil ${className}`} aria-hidden="true" />
  );
}

type VocabularyFormProps = {
  entry: Entry;
  labels: VocabularyLabels;
  columnIds: ColumnIds;
  focus: boolean;
  onSave: (entry: Entry) => Promise<void>;
  /** Only for existing entries. */
  onCancel?: () => void;
};

/** Adds or changes a line of the dictionary or the snippets, in the list's columns. */
export function VocabularyForm({
  entry,
  labels,
  columnIds,
  focus,
  onSave,
  onCancel,
}: VocabularyFormProps) {
  const id = useId();
  const [values, setValues] = useState({ said: entry.said, written: entry.written });
  const [error, setError] = useState<string>();
  const missing = labels.required.some((f) => values[f].trim() === "");
  const editing = onCancel !== undefined;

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
    if (e.key === "Escape") onCancel?.();
    if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) save();
  };
  const field = (name: Field, first: boolean) => {
    const props = {
      value: values[name],
      placeholder: name === "said" ? labels.saidPlaceholder : labels.writtenPlaceholder,
      "aria-labelledby": columnIds[name],
      "aria-invalid": error !== undefined,
      "aria-describedby": `${id}-error`,
      autoFocus: first && focus,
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
  const [first, second] = order(labels);
  const button = (
    <Button
      type="submit"
      className="w-full px-3"
      disabled={missing}
      aria-describedby={`${id}-hint`}
    >
      {editing ? "Save" : labels.add}
    </Button>
  );

  return (
    <form
      onSubmit={submit}
      onKeyDown={onKeyDown}
      className={`${rowStyle} py-3 pr-3 pl-4 ${editing ? "bg-leaf/[0.04]" : "bg-wash/60"}`}
    >
      <div className={`${columns} items-start`}>
        {field(first, true)}
        <Arrow labels={labels} className="mt-2.5" />
        {field(second, false)}
        {editing ? (
          <div className="col-start-4 flex flex-col gap-1.5">
            {button}
            <Button variant="ghost" className="h-8 w-full" onClick={onCancel}>
              Cancel
            </Button>
          </div>
        ) : (
          button
        )}
      </div>
      <span id={`${id}-hint`} className="sr-only">
        {missing ? labels.requiredHint : ""}
      </span>
      <p
        id={`${id}-error`}
        role="alert"
        className="mt-1.5 px-[13px] text-sm text-live empty:hidden"
      >
        {error}
      </p>
    </form>
  );
}
