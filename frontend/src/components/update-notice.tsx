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
    <div className="rounded-xl bg-leaf/12 px-3 py-2.5 text-sm">
      <p className="font-medium">Voocl {version} is ready.</p>
      <Button
        variant="quiet"
        className="h-auto text-sm"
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
