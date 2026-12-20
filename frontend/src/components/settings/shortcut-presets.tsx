import { Button } from "@/components/ui/button";
import { useSettings } from "@/hooks/use-settings";
import { reportError } from "@/lib/report-error";

/** Replaces all shortcuts at once. */
export function ShortcutPresets() {
  const { applyShortcutPreset } = useSettings();
  return (
    <p className="flex flex-wrap gap-x-4 py-2">
      <Button
        variant="quiet"
        onClick={() => {
          applyShortcutPreset("wispr").catch(reportError);
        }}
      >
        Use Wispr Flow’s shortcuts
      </Button>
      <Button
        variant="quiet"
        onClick={() => {
          applyShortcutPreset("voocl").catch(reportError);
        }}
      >
        Reset to Voocl’s
      </Button>
    </p>
  );
}
