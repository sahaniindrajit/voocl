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
    <div className="rounded-lg bg-leaf/10 px-3 py-2.5 text-sm">
      <p className="font-semibold">Voocl {version} is ready</p>
      <Button
        variant="ghost"
        className="-mx-2 mt-0.5 text-link enabled:hover:bg-leaf/10 enabled:hover:text-link"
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
  );
}
