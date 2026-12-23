import { type KeyboardEvent, type SyntheticEvent, useId, useState } from "react";
import { Row } from "@/components/page";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { Entry } from "@/hooks/use-vocabulary";
import { messageOf } from "@/lib/report-error";

export type VocabularyLabels = {
  said: string;
  saidPlaceholder: string;
  written: string;
  writtenPlaceholder: string;
  /** Whether what's written can have several lines. */
  multiline: boolean;
  add: string;
};

type VocabularyFormProps = {
  entry: Entry;
  labels: VocabularyLabels;
  focus: boolean;
  onSave: (entry: Entry) => Promise<void>;
  /** Only for existing entries. */
  onCancel?: () => void;
};

/** Adds or changes a line of the dictionary or the snippets. */
export function VocabularyForm({ entry, labels, focus, onSave, onCancel }: VocabularyFormProps) {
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
    "aria-label": labels.written,
    "aria-invalid": error !== undefined,
    "aria-describedby": id,
  };

  return (
    <form onSubmit={submit} onKeyDown={onKeyDown} className="border-rule not-first:border-t">
      <Row
        margin={
          <Input
            aria-label={labels.said}
            placeholder={labels.saidPlaceholder}
            value={said}
            onChange={(e) => {
              setSaid(e.target.value);
            }}
          />
        }
      >
        <div className="flex items-start gap-2">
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
          {onCancel !== undefined && (
            <Button variant="outline" onClick={onCancel}>
              Cancel
            </Button>
          )}
          <Button type="submit" disabled={said.trim() === "" && written.trim() === ""}>
            {onCancel === undefined ? labels.add : "Save"}
          </Button>
        </div>
        <p id={id} role="alert" className="mt-1.5 text-sm text-live empty:hidden">
          {error}
        </p>
      </Row>
    </form>
  );
}
