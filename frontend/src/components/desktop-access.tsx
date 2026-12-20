import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { type Missing, useDesktopAccess } from "@/hooks/use-desktop-access";
import { reportError } from "@/lib/report-error";

const explanations: Record<Missing, string> = {
  everything:
    "Your desktop decides which apps get shortcuts and may press keys. It will ask you about both.",
  shortcuts: "Without shortcuts you can’t start a dictation.",
  pasting:
    "Voocl may not press keys yet, so it only copies your text. You’d paste it yourself with Ctrl + V.",
  "no-shortcuts":
    "This desktop has no shortcuts for apps in a Wayland session. GNOME 48, KDE Plasma 6 and later have them. Or sign out and choose a session with X11 or Xorg in its name.",
  "no-pasting":
    "This desktop doesn’t let apps press keys, so Voocl copies your text. Paste it with Ctrl + V.",
};

/**
 * Says what the user's desktop doesn't allow yet, and asks for it. Empty if nothing is missing.
 * children goes next to the button.
 */
export function DesktopAccess({ children }: { children?: ReactNode }) {
  const { missing, canAsk, asking, ask } = useDesktopAccess();
  if (missing === undefined) return null;
  const asksAboutKeys = missing === "everything" || missing === "pasting";

  return (
    <div className="max-w-[30rem] py-1.5">
      <p>{explanations[missing]}</p>
      {asksAboutKeys && (
        <p className="mt-2 text-sm text-pencil">
          The question about keys is called remote desktop or remote control. Switch on “Allow
          Remote Interaction” if you see it. Voocl can’t see your screen.
        </p>
      )}
      {canAsk && (
        <p className="mt-4 flex items-center gap-4">
          <Button
            disabled={asking}
            onClick={() => {
              ask().catch(reportError);
            }}
          >
            {asking ? "Waiting for your answer" : "Ask now"}
          </Button>
          {children}
        </p>
      )}
    </div>
  );
}
