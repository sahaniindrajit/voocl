import { Check } from "lucide-react";
import { type SyntheticEvent, useId, useState } from "react";
import { Confirm } from "@/components/confirm";
import { KeyHelp } from "@/components/settings/key-help";
import type { KeyDraft } from "@/components/settings/mode-needs";
import { Button } from "@/components/ui/button";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { MoreMenu } from "@/components/ui/menu-button";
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

  if (!saved && draft !== undefined) return <KeyDraftField account={account} draft={draft} />;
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
      <p className="mr-auto flex items-center gap-2">
        <Check className="size-4 text-ok" aria-hidden="true" />
        <span>
          {name} key saved <span className="text-pencil">in your system’s password store</span>
        </span>
      </p>
      <Button
        variant="ghost"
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

function KeyInput({ account, value, onChange, error, describedBy }: KeyInputProps) {
  const { name } = accounts[account];
  return (
    <Input
      type="password"
      autoComplete="off"
      spellCheck={false}
      aria-label={`${name} key`}
      aria-invalid={error !== undefined}
      aria-describedby={describedBy}
      placeholder={`Paste your ${name} key`}
      value={value}
      onChange={(e) => {
        onChange(e.target.value);
      }}
    />
  );
}

function KeyMessage({ account, error, id }: { account: KeyAccount; error?: string; id: string }) {
  return (
    <div id={id} className="mt-1.5">
      {error === undefined ? (
        <KeyHelp account={account} />
      ) : (
        <p role="alert" className="text-sm text-live">
          {error}
        </p>
      )}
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
      <KeyMessage account={account} error={draft.error} id={id} />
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
      <div className="flex items-center gap-2">
        <KeyInput account={account} value={key} onChange={setKey} error={error} describedBy={id} />
        {onCancel !== undefined && (
          <Button variant="outline" onClick={onCancel}>
            Cancel
          </Button>
        )}
        <Button type="submit" disabled={checking || key.trim() === ""} aria-describedby={id}>
          {checking ? "Checking…" : "Save key"}
        </Button>
      </div>
      <KeyMessage account={account} error={error} id={id} />
    </form>
  );
}
