import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { useAccessibility } from "@/hooks/use-accessibility";
import { reportError } from "@/lib/report-error";

/**
 * Asks for Accessibility on macOS. Empty elsewhere, and once it's allowed. children goes next to
 * the button.
 */
export function AccessibilityAccess({ children }: { children?: ReactNode }) {
  const { missing, asking, ask } = useAccessibility();
  if (!missing) return null;
  return (
    <div className="max-w-[30rem] py-1.5">
      <p>
        macOS lets Voocl notice your shortcut and paste only with Accessibility. Voocl doesn’t read
        your screen.
      </p>
      <p className="mt-2 text-sm text-pencil">
        System Settings opens on Privacy &amp; Security, Accessibility. Switch on Voocl there.
      </p>
      <p className="mt-4 flex items-center gap-4">
        <Button
          disabled={asking}
          onClick={() => {
            ask().catch(reportError);
          }}
        >
          {asking ? "Waiting for you to switch it on" : "Open System Settings"}
        </Button>
        {children}
      </p>
    </div>
  );
}
