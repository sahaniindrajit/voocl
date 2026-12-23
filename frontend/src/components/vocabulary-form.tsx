import { ArrowRight } from "lucide-react";
import { type KeyboardEvent, type SyntheticEvent, useId, useState } from "react";
import { rowStyle } from "@/components/page";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { Entry } from "@/hooks/use-vocabulary";
import { messageOf } from "@/lib/report-error";

export type VocabularyLabels = {
  /** The column headings, which also name the fields. */
  said: string;
  written: string;
  saidPlaceholder: string;
  writtenPlaceholder: string;
  /** Whether what's written can have several lines. */
  multiline: boolean;
  add: string;
};

/** The ids of the column headings, which name the fields. */
export type ColumnIds = { said: string; written: string };

/** The columns of a line: what's said, an arrow, what's written, and its buttons. */
export const columns = "grid grid-cols-[minmax(0,1fr)_1.5rem_minmax(0,1.4fr)_auto] gap-x-3";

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
  const [said, setSaid] = useState(entry.said);
  const [written, setWritten] = useState(entry.written);
  const [error, setError] = useState<string>();

  const save = () => {
    setError(undefined);
    onSave({ id: entry.id, said, written }).catch((e: unknown) => {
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
  const field = {
    value: written,
    placeholder: labels.writtenPlaceholder,
    "aria-labelledby": columnIds.written,
    "aria-invalid": error !== undefined,
    "aria-describedby": id,
  };

  return (
    <form
      onSubmit={submit}
      onKeyDown={onKeyDown}
      className={`${rowStyle} py-3 pr-3 pl-4 ${onCancel === undefined ? "bg-wash/60" : "bg-leaf/[0.04]"}`}
    >
      <div className={`${columns} items-start`}>
        <Input
          aria-labelledby={columnIds.said}
          placeholder={labels.saidPlaceholder}
          value={said}
          onChange={(e) => {
            setSaid(e.target.value);
          }}
        />
        <ArrowRight className="mt-2.5 size-4 justify-self-center text-pencil" aria-hidden="true" />
        {labels.multiline ? (
          <Textarea
            {...field}
            autoFocus={focus}
            onChange={(e) => {
              setWritten(e.target.value);
            }}
          />
        ) : (
          <Input
            {...field}
            autoFocus={focus}
            onChange={(e) => {
              setWritten(e.target.value);
            }}
          />
        )}
        <div className="flex gap-2">
          {onCancel !== undefined && (
            <Button variant="outline" onClick={onCancel}>
              Cancel
            </Button>
          )}
          <Button type="submit" disabled={said.trim() === "" && written.trim() === ""}>
            {onCancel === undefined ? labels.add : "Save"}
          </Button>
        </div>
      </div>
      <p id={id} role="alert" className="mt-1.5 text-sm text-live empty:hidden">
        {error}
      </p>
    </form>
  );
}
