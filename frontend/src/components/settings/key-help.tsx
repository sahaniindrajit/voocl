import { ArrowSquareOutIcon } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { accounts, type KeyAccount } from "@/lib/accounts";
import { openLink } from "@/lib/open-link";

/** Above a key field, on the right of its line: where to get a key, from the provider its name says. */
export function KeyHelp({ account }: { account: KeyAccount }) {
  const { name, page } = accounts[account];
  return (
    <p className="text-sm text-pencil">
      <Button
        variant="link"
        className="mx-0 h-auto gap-1 px-0 [&_svg]:size-3.5"
        onClick={() => {
          openLink(page);
        }}
      >
        Get a key<span className="sr-only"> from {name}</span>
        <ArrowSquareOutIcon aria-hidden="true" />
      </Button>
      <span className="sr-only">, takes 2 minutes</span>
    </p>
  );
}
