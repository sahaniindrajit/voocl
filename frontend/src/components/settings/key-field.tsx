import { Check, ClipboardPaste } from "lucide-react";
import { type SyntheticEvent, useId, useState } from "react";
import { Confirm } from "@/components/confirm";
import { KeyHelp } from "@/components/settings/key-help";
import type { KeyDraft } from "@/components/settings/mode-needs";
import { Button } from "@/components/ui/button";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { MoreMenu } from "@/components/ui/menu-button";
import { Tooltip } from "@/components/ui/tooltip";
import { Account, useSettings } from "@/hooks/use-settings";
import { accounts, type KeyAccount } from "@/lib/accounts";
import { messageOf, reportError } from "@/lib/report-error";

type KeyFieldProps = {
  account: KeyAccount;
  /** In the setup: a field without its own Save button. */
  draft?: KeyDraft;
};

/** Saves, replaces or removes an API key. A saved key is never shown. */
export function KeyField({ account, draft }: KeyFieldProps) {
  const { hasOpenaiKey, hasAnthropicKey, deleteKey } = useSettings();
  const [replacing, setReplacing] = useState(false);
  const [removing, setRemoving] = useState(false);
  const saved = account === Account.OpenAI ? hasOpenaiKey : hasAnthropicKey;
  const { name } = accounts[account];

  // In the setup, the field stays a moment after saving, to say the key works.
  if (draft !== undefined && (!saved || draft.check === "works")) {
    return <KeyDraftField account={account} draft={draft} />;
  }
  if (!saved || replacing) {
    return (
      <KeyForm
        account={account}
        onSaved={() => {
          setReplacing(false);
        }}
        onCancel={
          replacing
            ? () => {
                setReplacing(false);
              }
            : undefined
        }
      />
    );
  }
  return (
    <div className="flex min-h-9 items-center gap-2">
      <p className="mr-auto flex min-w-0 items-center gap-2">
        <Check className="size-4 shrink-0 text-ok" aria-hidden="true" />
        <span className="font-medium">{name} key</span>
        <span className="truncate text-sm text-pencil">Saved in your system’s password store</span>
      </p>
      <Button
        variant="outline"
        onClick={() => {
          setReplacing(true);
        }}
      >
        Replace
      </Button>
      <MoreMenu label={`More for the ${name} key`}>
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
  error: string | undefined;
  describedBy: string;
};

/** The field, with its name above it, where to get a key above that, and Paste inside it. */
function KeyInput({ account, value, onChange, error, describedBy }: KeyInputProps) {
  const { name } = accounts[account];
  const id = useId();
  const paste = usePaste(onChange);
  return (
    <>
      <div className="mb-1.5 flex h-6 items-center justify-between gap-4">
        <label htmlFor={id} className="text-sm font-medium">
          {name} API key
        </label>
        <KeyHelp account={account} />
      </div>
      <div className="relative">
        <Input
          id={id}
          type="password"
          autoComplete="off"
          spellCheck={false}
          aria-invalid={error !== undefined}
          aria-describedby={describedBy}
          placeholder={account === Account.Anthropic ? "sk-ant-…" : "sk-…"}
          value={value}
          className={paste === undefined ? "" : "pr-10"}
          onChange={(e) => {
            onChange(e.target.value);
          }}
        />
        {paste !== undefined && (
          <Tooltip label="Paste">
            <Button
              variant="icon"
              aria-label="Paste"
              className="absolute top-1/2 right-1.5 size-6 -translate-y-1/2 rounded-sm [&_svg]:size-3.5"
              onClick={paste}
            >
              <ClipboardPaste />
            </Button>
          </Tooltip>
        )}
      </div>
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

type KeyMessageProps = { error?: string; check?: "checking" | "works"; id: string };

/** Under the field: an error, the check's progress, or where the key is kept. */
function KeyMessage({ error, check, id }: KeyMessageProps) {
  let message = <p className="text-sm text-pencil">Kept in your system’s password store</p>;
  if (error !== undefined) {
    message = (
      <p role="alert" className="text-sm text-live">
        {error}
      </p>
    );
  } else if (check === "checking") {
    message = <p className="text-sm text-pencil">Checking your key…</p>;
  } else if (check === "works") {
    message = (
      <p className="flex animate-pop items-center gap-1.5 text-sm font-medium text-ok">
        <Check className="size-4" strokeWidth={2.5} aria-hidden="true" />
        Key works
      </p>
    );
  }
  return (
    <div id={id} aria-live="polite" className="mt-1.5">
      {message}
    </div>
  );
}

/** The setup's field: Continue checks and saves the key. */
function KeyDraftField({ account, draft }: { account: KeyAccount; draft: KeyDraft }) {
  const id = useId();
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
        error={draft.error}
        describedBy={id}
      />
      <KeyMessage error={draft.error} check={draft.check} id={id} />
    </form>
  );
}

type KeyFormProps = {
  account: KeyAccount;
  onSaved: () => void;
  onCancel: (() => void) | undefined;
};

function KeyForm({ account, onSaved, onCancel }: KeyFormProps) {
  const id = useId();
  const { saveKey } = useSettings();
  const [key, setKey] = useState("");
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState<string>();

  const submit = (e: SyntheticEvent) => {
    e.preventDefault();
    setError(undefined);
    setChecking(true);
    saveKey(account, key.trim())
      .then(onSaved, (e: unknown) => {
        setError(messageOf(e));
      })
      .finally(() => {
        setChecking(false);
      });
  };

  return (
    <form onSubmit={submit}>
      <KeyInput account={account} value={key} onChange={setKey} error={error} describedBy={id} />
      <KeyMessage error={error} check={checking ? "checking" : undefined} id={id} />
      <div className="mt-3 flex items-center gap-2">
        {onCancel !== undefined && (
          <Button variant="outline" className="h-9 text-base" onClick={onCancel}>
            Cancel
          </Button>
        )}
        <Button
          type="submit"
          disabled={checking || key.trim() === ""}
          aria-describedby={key.trim() === "" ? `${id}-why` : id}
        >
          {checking ? "Checking…" : "Save key"}
        </Button>
        {key.trim() === "" && (
          <span id={`${id}-why`} className="text-sm text-pencil">
            Paste a key to save it
          </span>
        )}
      </div>
    </form>
  );
}
