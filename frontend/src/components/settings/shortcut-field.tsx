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
 * The shortcuts of an action as fields holding their keys: click one and
 * press the new keys. A "…" inside the first field's right edge adds another
 * or removes one; nothing shows outside the 240 px fields.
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

  const menu = (canAdd || removable.length > 0) && (
    <MoreMenu
      label={`More for ${name}`}
      className="size-7 rounded-sm opacity-0 transition-opacity group-focus-within/row:opacity-100 group-hover/row:opacity-100 data-[state=open]:opacity-100 [&_svg]:size-4 [@media(hover:none)]:opacity-100"
    >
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
  );

  return (
    <div className="flex max-w-full flex-col items-end">
      <div className="flex max-w-full flex-col gap-1.5">
        {pills.map((shortcut, index) => {
          const busy = capturing && index === changing;
          const unset = shortcut === "" && !busy;
          // The first one has the "…" menu on its left, so the keys stay on the edge.
          const withMenu = index === 0 && menu !== false && !busy;
          return (
            <div key={shortcut} className="flex items-center justify-end gap-1">
              {withMenu && menu}
              <button
                type="button"
                data-slot="shortcut-field"
                aria-label={
                  busy
                    ? `Cancel changing the shortcut for ${name}`
                    : `Change ${keys(shortcut) || "the shortcut"} for ${name}`
                }
                title={busy ? "Esc to cancel" : "Click and press new keys"}
                onClick={() => {
                  if (busy) cancel();
                  else change(index).catch(show);
                }}
                className={`flex h-8 items-center rounded-md transition-[background-color,box-shadow] ${
                  busy
                    ? "w-60 max-w-full justify-between bg-paper px-2.5 shadow-[0_0_0_2px_var(--accent)] focus-visible:outline-none"
                    : unset
                      ? "bg-fill px-3 hover:bg-fill-hover"
                      : "border border-field bg-paper px-[3px] hover:border-pencil"
                }`}
              >
                {busy ? (
                  <>
                    <span className="flex items-center gap-2 text-md font-medium">
                      <span className="size-1.5 animate-pulse rounded-full bg-live" />
                      Press keys…
                    </span>
                    <span className="text-sm text-pencil" aria-hidden="true">
                      Esc to cancel
                    </span>
                  </>
                ) : unset ? (
                  <span className="text-md font-medium whitespace-nowrap">Add shortcut</span>
                ) : (
                  <Keys shortcut={keys(shortcut)} size="md" flat />
                )}
              </button>
            </div>
          );
        })}
      </div>
      <span role="status" className="sr-only">
        {capturing && "Press the new keys. Esc cancels."}
      </span>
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
