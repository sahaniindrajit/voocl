import { type SyntheticEvent, useId, useState } from "react";
import { Confirm } from "@/components/confirm";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Account, useSettings } from "@/hooks/use-settings";
import { openLink } from "@/lib/open-link";
import { messageOf, reportError } from "@/lib/report-error";

const accounts = {
  [Account.OpenAI]: { name: "OpenAI", page: "https://platform.openai.com/api-keys" },
  [Account.Anthropic]: { name: "Anthropic", page: "https://platform.claude.com/settings/keys" },
};

type KeyFieldProps = { account: keyof typeof accounts };

/** Saves, replaces or removes an API key. A saved key is never shown. */
export function KeyField({ account }: KeyFieldProps) {
  const { hasOpenaiKey, hasAnthropicKey, deleteKey } = useSettings();
  const [replacing, setReplacing] = useState(false);
  const saved = account === Account.OpenAI ? hasOpenaiKey : hasAnthropicKey;
  const { name } = accounts[account];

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
    <p className="flex flex-wrap items-baseline gap-x-4 py-1.5">
      <span>Saved in your system’s password store.</span>
      <Button
        variant="quiet"
        onClick={() => {
          setReplacing(true);
        }}
      >
        Replace
      </Button>
      <Confirm
        title={`Remove the ${name} key?`}
        description={`Voocl can’t use ${name} until you add a key again.`}
        action="Remove"
        onConfirm={() => {
          deleteKey(account).catch(reportError);
        }}
      >
        <Button variant="quiet">Remove</Button>
      </Confirm>
    </p>
  );
}

type KeyFormProps = KeyFieldProps & { onSaved: () => void; onCancel: (() => void) | undefined };

function KeyForm({ account, onSaved, onCancel }: KeyFormProps) {
  const id = useId();
  const { saveKey } = useSettings();
  const [key, setKey] = useState("");
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState<string>();
  const { name, page } = accounts[account];

  const submit = (e: SyntheticEvent) => {
    e.preventDefault();
    setError(undefined);
    setChecking(true);
    saveKey(account, key)
      .then(onSaved, (e: unknown) => {
        setError(messageOf(e));
      })
      .finally(() => {
        setChecking(false);
      });
  };

  return (
    <form onSubmit={submit}>
      <div className="flex items-end gap-4">
        <Input
          type="password"
          autoComplete="off"
          spellCheck={false}
          aria-label={`${name} key`}
          aria-invalid={error !== undefined}
          aria-describedby={id}
          placeholder={`Paste your ${name} key`}
          value={key}
          onChange={(e) => {
            setKey(e.target.value);
          }}
        />
        {onCancel !== undefined && (
          <Button variant="outline" onClick={onCancel}>
            Cancel
          </Button>
        )}
        <Button type="submit" disabled={checking || key.trim() === ""}>
          {checking ? "Checking" : "Save key"}
        </Button>
      </div>
      <p id={id} role={error === undefined ? undefined : "alert"} className="mt-1 text-sm">
        {error === undefined ? (
          <Button
            variant="quiet"
            onClick={() => {
              openLink(page);
            }}
          >
            Get a key from {name}
          </Button>
        ) : (
          <span className="text-live">{error}</span>
        )}
      </p>
    </form>
  );
}
