import {
  CheckCircleIcon,
  CheckIcon,
  CircleNotchIcon,
  ClipboardTextIcon,
} from "@phosphor-icons/react";
import { type SyntheticEvent, useId, useState } from "react";
import { keyStore } from "@/lib/platform";
import { Confirm } from "@/components/confirm";
import { KeyHelp } from "@/components/settings/key-help";
import type { KeyDraft } from "@/components/settings/mode-needs";
import { Button } from "@/components/ui/button";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { MoreMenu } from "@/components/ui/menu-button";
import { Tooltip } from "@/components/ui/tooltip";
import { useFocusLater } from "@/hooks/use-focus-later";
import { Account, useSettings } from "@/hooks/use-settings";
import { accounts, type KeyAccount } from "@/lib/accounts";
import { messageOf, reportError } from "@/lib/report-error";

type KeyFieldProps = {
  account: KeyAccount;
  /** In the setup: a field without its own Save button; Continue saves a typed key. */
  draft?: KeyDraft;
};

/** Saves, replaces or removes an API key. A saved key is never shown. */
export function KeyField({ account, draft }: KeyFieldProps) {
  const { hasOpenaiKey, hasAnthropicKey, deleteKey } = useSettings();
  const [replacing, setReplacing] = useState(false);
  const [removing, setRemoving] = useState(false);
  const saved = account === Account.OpenAI ? hasOpenaiKey : hasAnthropicKey;
  const { name } = accounts[account];
  const focusLater = useFocusLater();
  const back = () => {
    setReplacing(false);
    focusLater("[data-replace]");
  };

  // In the setup, the field stays after saving, to say the key is saved.
  if (draft !== undefined && (!saved || draft.check === "saved")) {
    return <KeyDraftField account={account} draft={draft} />;
  }
  if (!saved || replacing) {
    return <KeyForm account={account} onSaved={back} onCancel={replacing ? back : undefined} />;
  }
  return (
    <div className="flex min-h-9 items-center gap-2">
      <p className="mr-auto flex min-w-0 flex-wrap items-center gap-x-2">
        <CheckCircleIcon className="size-5 shrink-0 text-ok" weight="fill" aria-hidden="true" />
        {/* The same label and note as the field's, so the row reads the same saved or not. */}
        <span className="text-md font-medium">{name} key saved</span>
        <span className="text-sm text-pencil">Kept in {keyStore}</span>
      </p>
      <Button
        variant="secondary"
        data-replace=""
        onClick={() => {
          setReplacing(true);
          focusLater('[data-fix="key"]');
        }}
      >
        Replace
      </Button>
      <MoreMenu label={`More for the ${name} key`} className="-mr-2">
        <DropdownMenuItem
          destructive
          onSelect={() => {
            setRemoving(true);
          }}
        >
          Remove key
        </DropdownMenuItem>
      </MoreMenu>
      <Confirm
        open={removing}
        onOpenChange={setRemoving}
        title={`Remove the ${name} key?`}
        description={`Voocl can’t use ${name} until you add a key again.`}
        action="Remove key"
        onConfirm={() => {
          deleteKey(account).catch(reportError);
        }}
      />
    </div>
  );
}

type KeyInputProps = {
  account: KeyAccount;
  value: string;
  onChange: (value: string) => void;
  /** A key was pasted, with the button or into the field: it's saved at once. */
  onPaste: (key: string) => void;
  error: string | undefined;
  /** The check's progress, if any: next to the field's name, where the hint is. */
  check?: "checking" | "saved";
};

/**
 * The field, with its name above it and, right of the name, where the key is
 * kept or how its check goes; where to get a key on the right of that line,
 * Paste inside the field, and an error under it.
 */
function KeyInput({ account, value, onChange, onPaste, error: ownError, check }: KeyInputProps) {
  const { keyringError } = useSettings();
  const { name } = accounts[account];
  // A key can't be read or saved while the keyring is locked, so that shows from the start.
  const error = ownError ?? (keyringError === "" ? undefined : messageOf(new Error(keyringError)));
  const id = useId();
  const statusId = useId();
  const errorId = useId();
  const busy = check === "checking";
  const pasted = (text: string) => {
    onChange(text);
    if (text !== "") onPaste(text);
  };
  const paste = usePaste(pasted);
  return (
    <>
      <div className="mb-1.5 flex h-6 items-center gap-4">
        <div className="mr-auto flex min-w-0 items-center gap-2">
          <label htmlFor={id} className="shrink-0 text-md font-medium">
            {name} API key
          </label>
          <KeyStatus check={check} id={statusId} />
        </div>
        <KeyHelp account={account} />
      </div>
      <div className="relative">
        <Input
          id={id}
          data-fix="key"
          type="password"
          autoComplete="off"
          spellCheck={false}
          aria-invalid={error !== undefined}
          aria-describedby={error === undefined ? statusId : `${statusId} ${errorId}`}
          placeholder={account === Account.Anthropic ? "sk-ant-…" : "sk-…"}
          value={value}
          readOnly={busy}
          className={`h-9 ${paste === undefined ? "" : "pr-10"}`}
          onChange={(e) => {
            onChange(e.target.value);
          }}
          onPaste={(e) => {
            e.preventDefault();
            pasted(e.clipboardData.getData("text").trim());
          }}
        />
        {paste !== undefined && (
          <Tooltip label="Paste key">
            {/* A 28 px target inside the 36 px field, its icon in pencil and ink on hover. */}
            <Button
              variant="icon"
              aria-label="Paste key"
              disabled={busy}
              className="absolute top-1/2 right-1 size-7 -translate-y-1/2 rounded-sm [&_svg]:size-4"
              onClick={paste}
            >
              <ClipboardTextIcon />
            </Button>
          </Tooltip>
        )}
      </div>
      {error !== undefined && (
        <p id={errorId} role="alert" className="mt-1.5 text-sm text-live">
          {error}
        </p>
      )}
    </>
  );
}

/**
 * Pastes the clipboard's text into the field. Undefined where the clipboard
 * can't be read, or once reading it failed, so the button goes away.
 */
function usePaste(onChange: (value: string) => void): (() => void) | undefined {
  const [failed, setFailed] = useState(false);
  // Older webviews have no clipboard API at all.
  const clipboard = navigator.clipboard as Clipboard | undefined;
  if (failed || clipboard === undefined) return undefined;
  return () => {
    navigator.clipboard.readText().then(
      (text) => {
        onChange(text.trim());
      },
      () => {
        setFailed(true);
      },
    );
  };
}

/** Right of the field's name: where the key is kept, or how its check goes. */
function KeyStatus({ check, id }: { check?: "checking" | "saved"; id: string }) {
  let message = <>Kept in {keyStore}</>;
  if (check === "checking") {
    message = (
      <>
        <CircleNotchIcon
          className="size-3 shrink-0 animate-spin motion-reduce:animate-none"
          weight="bold"
          aria-hidden="true"
        />
        Checking your key…
      </>
    );
  } else if (check === "saved") {
    message = (
      <span className="flex animate-pop items-center gap-1.5 font-medium text-ok">
        <CheckIcon className="size-3.5" weight="bold" aria-hidden="true" />
        Key saved
      </span>
    );
  }
  return (
    <span
      id={id}
      aria-live="polite"
      className="flex min-w-0 items-center gap-1.5 truncate text-sm text-pencil"
    >
      {message}
    </span>
  );
}

/** The setup's field: a pasted key is saved at once, a typed one by Enter or Continue. */
function KeyDraftField({ account, draft }: { account: KeyAccount; draft: KeyDraft }) {
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        draft.onSubmit();
      }}
    >
      <KeyInput
        account={account}
        value={draft.value}
        onChange={draft.onChange}
        onPaste={draft.onPaste}
        error={draft.error}
        check={draft.check}
      />
    </form>
  );
}

type KeyFormProps = {
  account: KeyAccount;
  onSaved: () => void;
  onCancel: (() => void) | undefined;
};

/**
 * The settings' field, the same as the setup's: a pasted key is checked and
 * saved at once; a typed one by Enter or Save.
 */
function KeyForm({ account, onSaved, onCancel }: KeyFormProps) {
  const { saveKey } = useSettings();
  const [key, setKey] = useState("");
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState<string>();

  const save = (value: string) => {
    if (value === "" || checking) return;
    setError(undefined);
    setChecking(true);
    saveKey(account, value)
      .then(onSaved, (e: unknown) => {
        setError(messageOf(e));
      })
      .finally(() => {
        setChecking(false);
      });
  };
  const submit = (e: SyntheticEvent) => {
    e.preventDefault();
    save(key.trim());
  };
  const typed = key.trim() !== "" && !checking;

  return (
    <form
      onSubmit={submit}
      onKeyDown={(e) => {
        if (e.key === "Escape") onCancel?.();
      }}
    >
      <KeyInput
        account={account}
        value={key}
        onChange={(value) => {
          setError(undefined);
          setKey(value);
        }}
        onPaste={save}
        error={error}
        check={checking ? "checking" : undefined}
      />
      <div className="mt-4 flex items-center justify-end gap-2">
        {onCancel !== undefined && (
          <Button variant="ghost" size="md" onClick={onCancel}>
            Cancel
          </Button>
        )}
        <Button type="submit" size="md" aria-disabled={!typed || undefined}>
          Save key
        </Button>
      </div>
    </form>
  );
}
