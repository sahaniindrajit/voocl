import { ChevronRight } from "lucide-react";
import { Collapsible } from "radix-ui";
import { Button } from "@/components/ui/button";
import { accounts, type KeyAccount } from "@/lib/accounts";
import { openLink } from "@/lib/open-link";

/** Under a key field: where the key is kept, and how to get one. */
export function KeyHelp({ account }: { account: KeyAccount }) {
  const { name, page, create } = accounts[account];
  return (
    <Collapsible.Root className="group/key">
      <p className="text-sm text-pencil">Stored in your system’s password store.</p>
      <Collapsible.Trigger className="mt-1 flex h-7 items-center gap-1 rounded-sm text-sm font-medium text-pencil hover:text-ink">
        <ChevronRight
          className="size-3.5 transition-transform group-data-[state=open]/key:rotate-90"
          aria-hidden="true"
        />
        How to get a key
      </Collapsible.Trigger>
      <Collapsible.Content>
        <ol className="mt-1 list-decimal space-y-1 pl-[2.125rem] text-sm text-pencil marker:tabular-nums">
          <li>
            Open{" "}
            <Button
              variant="link"
              className="mx-0 h-auto px-0"
              onClick={() => {
                openLink(page);
              }}
            >
              {name}’s API keys page
            </Button>{" "}
            and sign in. Add a payment method if it asks.
          </li>
          <li>Click {create}.</li>
          <li>Copy the key and paste it above.</li>
        </ol>
      </Collapsible.Content>
    </Collapsible.Root>
  );
}
