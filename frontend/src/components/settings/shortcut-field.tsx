import { Plus } from "lucide-react";
import { useState } from "react";
import { Keys } from "@/components/keys";
import { DropdownMenuItem, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
import { MoreMenu } from "@/components/ui/menu-button";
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

/**
 * The shortcuts of an action as pills: click one and press the new keys. A
 * menu next to them adds another or removes one.
 */
export function ShortcutField({ action, name, optional, several }: ShortcutFieldProps) {
  const { settings, update } = useSettings();
  const { capturing, capture, cancel } = useShortcutCapture();
  const [changing, setChanging] = useState(0); // the pill being changed
  const [note, setNote] = useState<{ text: string; error: boolean }>();
  const shortcuts = settings.shortcuts[action] ?? [];
  const adding = capturing && changing === shortcuts.length;
  const pills = shortcuts.length === 0 || adding ? [...shortcuts, ""] : shortcuts;
  const removable = shortcuts.filter(() => optional === true || shortcuts.length > 1);
  const canAdd = several === true && shortcuts.length > 0 && !capturing;

  const save = async (next: string[]) => {
    setNote(undefined);
    await update({ shortcuts: { ...settings.shortcuts, [action]: next } });
  };
  const change = async (index: number) => {
    setNote(undefined);
    setChanging(index);
    const captured = await capture();
    if (captured === null || captured.shortcut === shortcuts[index]) return;
    await save([...shortcuts.slice(0, index), captured.shortcut, ...shortcuts.slice(index + 1)]);
    if (captured.usedFor !== "") {
      const text = `Saved. ${captured.usedFor} also uses ${keys(captured.shortcut)}.`;
      setNote({ text, error: false });
    }
  };
  const show = (error: unknown) => {
    setNote({ text: messageOf(error), error: true });
  };

  return (
    <div className="flex flex-col items-end">
      {/* The keys end on the row's edge; the menu shows left of them, over the gap. */}
      <div className="relative -mr-2.5 flex items-center">
        <div className="flex flex-wrap justify-end gap-1.5">
          {pills.map((shortcut, index) => {
            const busy = capturing && index === changing;
            const unset = shortcut === "" && !busy;
            // Outlined pills end on the row's edge, like the keys inside the others.
            const edge = index === pills.length - 1 ? "mr-2.5" : "";
            return (
              <button
                key={shortcut}
                type="button"
                aria-live="polite"
                aria-label={
                  busy ? "Cancel" : `Change ${keys(shortcut) || "the shortcut"} for ${name}`
                }
                title={busy ? "Esc to cancel" : "Click and press new keys"}
                onClick={() => {
                  if (busy) cancel();
                  else change(index).catch(show);
                }}
                className={`flex h-8 items-center rounded-md px-2.5 transition-[border-color,background-color,box-shadow] ${
                  busy
                    ? `w-[140px] ${edge} justify-center border border-leaf bg-leaf/[0.06] text-md font-medium text-link ring-3 ring-leaf/20`
                    : unset
                      ? `w-[140px] ${edge} justify-center border border-dashed border-field text-md font-medium text-link hover:border-leaf hover:bg-leaf/[0.04]`
                      : "justify-end hover:bg-wash"
                }`}
              >
                {busy ? (
                  <span className="flex items-center gap-2">
                    <span className="size-1.5 animate-pulse rounded-full bg-leaf" />
                    Press keys…
                  </span>
                ) : unset ? (
                  <span className="flex items-center gap-1">
                    <Plus className="size-3.5" aria-hidden="true" />
                    Set shortcut
                  </span>
                ) : (
                  <Keys shortcut={keys(shortcut)} />
                )}
              </button>
            );
          })}
        </div>
        {(canAdd || removable.length > 0) && (
          // Shown when the row is pointed at or reached with the keyboard.
          <div className="absolute top-1/2 right-full mr-1 -translate-y-1/2 opacity-0 transition-opacity group-focus-within/row:opacity-100 group-hover/row:opacity-100 has-[[data-state=open]]:opacity-100">
            <MoreMenu label={`More for ${name}`}>
              {canAdd && (
                <DropdownMenuItem
                  aria-label={`Add another shortcut for ${name}`}
                  onSelect={() => {
                    change(shortcuts.length).catch(show);
                  }}
                >
                  Add another shortcut
                </DropdownMenuItem>
              )}
              {canAdd && removable.length > 0 && <DropdownMenuSeparator />}
              {removable.map((shortcut) => (
                <DropdownMenuItem
                  key={shortcut}
                  destructive
                  aria-label={`Remove ${keys(shortcut)} for ${name}`}
                  onSelect={() => {
                    save(shortcuts.filter((s) => s !== shortcut)).catch(show);
                  }}
                >
                  Remove {keys(shortcut)}
                </DropdownMenuItem>
              ))}
            </MoreMenu>
          </div>
        )}
      </div>
      {note !== undefined && (
        <p
          role="alert"
          className={`mt-1.5 max-w-[22rem] text-right text-sm ${note.error ? "text-live" : "text-pencil"}`}
        >
          {note.text}
        </p>
      )}
    </div>
  );
}
