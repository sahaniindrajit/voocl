import { Check } from "lucide-react";
import { type SyntheticEvent, useId, useState } from "react";
import { Confirm } from "@/components/confirm";
import { Button } from "@/components/ui/button";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { MoreMenu } from "@/components/ui/menu-button";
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
  const [removing, setRemoving] = useState(false);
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
      <div className="flex items-center gap-2">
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
          {checking ? "Checking…" : "Save key"}
        </Button>
      </div>
      <div id={id} className="mt-1.5 flex min-h-7 items-center text-sm">
        {error === undefined ? (
          <span className="text-pencil">
            Stored in your system’s password store.{" "}
            <Button
              variant="link"
              className="mx-0"
              onClick={() => {
                openLink(page);
              }}
            >
              Get a key from {name}
            </Button>
          </span>
        ) : (
          <span role="alert" className="text-live">
            {error}
          </span>
        )}
      </div>
    </form>
  );
}
