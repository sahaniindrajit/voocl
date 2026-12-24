import { RocketLaunchIcon } from "@phosphor-icons/react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useUpdate } from "@/hooks/use-update";
import { reportError } from "@/lib/report-error";

/** Offers to install a new version once it's downloaded. */
export function UpdateNotice() {
  const { version, restart } = useUpdate();
  const [restarting, setRestarting] = useState(false);
  if (version === "") return null;
  return (
    <div className="flex items-start gap-2.5 rounded-float bg-leaf px-2.5 py-3 text-sm text-on-leaf max-sm:hidden">
      <RocketLaunchIcon className="size-5 shrink-0" weight="fill" aria-hidden="true" />
      <div>
        <p className="leading-5 font-semibold">Voocl {version} is ready</p>
        <Button
          variant="text"
          className="h-6 text-on-leaf underline enabled:hover:text-on-leaf"
          disabled={restarting}
          onClick={() => {
            setRestarting(true);
            restart().catch((error: unknown) => {
              setRestarting(false);
              reportError(error);
            });
          }}
        >
          Restart to update
        </Button>
      </div>
    </div>
  );
}
