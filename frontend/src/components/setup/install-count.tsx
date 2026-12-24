import { Button } from "@/components/ui/button";
import { useCountsInstalls } from "@/hooks/use-counts-installs";
import { useSettings } from "@/hooks/use-settings";
import { reportError } from "@/lib/report-error";

/** Says that installs are counted, and how to switch it off. The setup's last step always has it. */
export function InstallCount() {
  const { settings, update } = useSettings();
  const countsInstalls = useCountsInstalls();
  if (!countsInstalls || !settings.telemetry) return null;
  return (
    <p className="mt-8 max-w-[64ch] text-sm leading-[1.125rem] text-pencil">
      Once a day, Voocl sends a random ID, its version and your operating system, to count installs.
      Never audio or text.{" "}
      <Button
        variant="text"
        className="text-ink"
        onClick={() => {
          update({ telemetry: false }).catch(reportError);
        }}
      >
        Switch off
      </Button>
    </p>
  );
}
