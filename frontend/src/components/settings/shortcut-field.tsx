import { Keys } from "@/components/keys";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { type Settings, useSettings } from "@/hooks/use-settings";
import { useShortcutCapture } from "@/hooks/use-shortcut-capture";
import { messageOf } from "@/lib/report-error";
import { keys } from "@/lib/shortcuts";

type ShortcutFieldProps = {
  action: keyof Settings["shortcuts"];
  name: string;
  /** Whether it can be left without a shortcut. */
  optional?: boolean;
  /** Whether to offer adding more than one. */
  several?: boolean;
};

/** Shows the shortcuts of an action and lets the user press others. */
export function ShortcutField({ action, name, optional, several }: ShortcutFieldProps) {
  const { settings, update } = useSettings();
  const { capturing, capture, cancel } = useShortcutCapture();
  const [changing, setChanging] = useState(0); // the row being changed
  const [note, setNote] = useState<{ text: string; error: boolean }>();
  const shortcuts = settings.shortcuts[action] ?? [];
  const adding = capturing && changing === shortcuts.length;
  const rows = shortcuts.length === 0 || adding ? [...shortcuts, ""] : shortcuts;

  const save = async (next: string[]) => {
    setNote(undefined);
    await update({ shortcuts: { ...settings.shortcuts, [action]: next } });
  };
  const change = async (row: number) => {
    setNote(undefined);
    setChanging(row);
    const captured = await capture();
    if (captured === null || captured.shortcut === shortcuts[row]) return;
    await save([...shortcuts.slice(0, row), captured.shortcut, ...shortcuts.slice(row + 1)]);
    if (captured.usedFor !== "") {
      const text = `Saved. ${captured.usedFor} also uses ${keys(captured.shortcut)}.`;
      setNote({ text, error: false });
    }
  };
  const show = (error: unknown) => {
    setNote({ text: messageOf(error), error: true });
  };

  return (
    <div>
      {rows.map((shortcut, row) => {
        const busy = capturing && row === changing;
        return (
          <div key={shortcut} className="flex min-h-9 items-center gap-4">
            <span className={busy ? "text-pencil" : "font-medium"} aria-live="polite">
              {busy ? (
                "Press the new keys, or Esc"
              ) : shortcut === "" ? (
                "None"
              ) : (
                <Keys shortcut={keys(shortcut)} />
              )}
            </span>
            <Button
              variant="quiet"
              aria-label={busy ? "Cancel" : `Change ${keys(shortcut)} for ${name}`}
              onClick={() => {
                if (busy) cancel();
                else change(row).catch(show);
              }}
            >
              {busy ? "Cancel" : "Change"}
            </Button>
            {!busy && shortcut !== "" && (optional || shortcuts.length > 1) && (
              <Button
                variant="quiet"
                aria-label={`Remove ${keys(shortcut)} for ${name}`}
                onClick={() => {
                  save(shortcuts.filter((s) => s !== shortcut)).catch(show);
                }}
              >
                Remove
              </Button>
            )}
            {several && !capturing && shortcut !== "" && row === rows.length - 1 && (
              <Button
                variant="quiet"
                aria-label={`Add another shortcut for ${name}`}
                onClick={() => {
                  change(rows.length).catch(show);
                }}
              >
                Add another
              </Button>
            )}
          </div>
        );
      })}
      {note !== undefined && (
        <p role="alert" className={`text-sm ${note.error ? "text-live" : "text-pencil"}`}>
          {note.text}
        </p>
      )}
    </div>
  );
}
