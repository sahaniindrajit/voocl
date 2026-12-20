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
  optional: boolean;
};

/** Shows a shortcut and lets the user press another one. */
export function ShortcutField({ action, name, optional }: ShortcutFieldProps) {
  const { settings, update } = useSettings();
  const { capturing, capture, cancel } = useShortcutCapture();
  const [note, setNote] = useState<{ text: string; error: boolean }>();
  const shortcut = settings.shortcuts[action];

  const save = async (next: string, usedFor = "") => {
    setNote(undefined);
    try {
      await update({ shortcuts: { ...settings.shortcuts, [action]: next } });
      if (usedFor !== "") {
        setNote({ text: `Saved. ${usedFor} also uses ${keys(next)}.`, error: false });
      }
    } catch (e) {
      setNote({ text: messageOf(e), error: true });
    }
  };
  const change = async () => {
    setNote(undefined);
    try {
      const captured = await capture();
      if (captured !== null) await save(captured.shortcut, captured.usedFor);
    } catch (e) {
      setNote({ text: messageOf(e), error: true });
    }
  };

  return (
    <div>
      <div className="flex items-baseline gap-4 py-1.5">
        <span className={capturing ? "text-pencil" : "font-semibold"} aria-live="polite">
          {capturing ? "Press the new keys, or Esc" : shortcut === "" ? "None" : keys(shortcut)}
        </span>
        <Button
          variant="quiet"
          aria-label={capturing ? "Cancel" : `Change the shortcut for ${name}`}
          onClick={capturing ? cancel : () => void change()}
        >
          {capturing ? "Cancel" : "Change"}
        </Button>
        {optional && !capturing && shortcut !== "" && (
          <Button
            variant="quiet"
            aria-label={`Remove the shortcut for ${name}`}
            onClick={() => void save("")}
          >
            Remove
          </Button>
        )}
      </div>
      {note !== undefined && (
        <p role="alert" className={`text-sm ${note.error ? "text-live" : "text-pencil"}`}>
          {note.text}
        </p>
      )}
    </div>
  );
}
