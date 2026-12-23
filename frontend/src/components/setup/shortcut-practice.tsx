import { Check, Info } from "lucide-react";
import { useEffect, useState } from "react";
import { Keys } from "@/components/keys";
import { ShortcutPresets } from "@/components/settings/shortcut-presets";
import { Button } from "@/components/ui/button";
import { DropdownMenuItem, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
import { useSettings } from "@/hooks/use-settings";
import { useShortcutCapture } from "@/hooks/use-shortcut-capture";
import { useShortcuts } from "@/hooks/use-shortcuts";
import { messageOf } from "@/lib/report-error";
import { keys } from "@/lib/shortcuts";

type Result =
  | { kind: "waiting" }
  | { kind: "done" }
  | { kind: "other"; shortcut: string }
  | { kind: "error"; message: string };

/**
 * Has the user press the push-to-talk shortcut once, so they know it before
 * they dictate. They can take what they pressed instead, or choose another.
 */
export function ShortcutPractice({ onDone }: { onDone: (done: boolean) => void }) {
  const { settings, update } = useSettings();
  const { pushToTalk, handsFree } = useShortcuts();
  const { capture, cancel } = useShortcutCapture();
  const [result, setResult] = useState<Result>({ kind: "waiting" });
  // Each round listens for one shortcut, to check it or, while changing, to use it.
  const [round, setRound] = useState({ n: 0, changing: false });
  const changing = round.changing;
  const known = (settings.shortcuts.pushToTalk ?? []).join("\n");

  const use = async (shortcut: string) => {
    await update({ shortcuts: { ...settings.shortcuts, pushToTalk: [shortcut] } });
    setResult({ kind: "done" });
  };
  const fail = (error: unknown) => {
    setResult({ kind: "error", message: messageOf(error) });
  };

  useEffect(() => {
    let live = true;
    capture().then(
      (captured) => {
        if (!live) return;
        if (captured === null) {
          // Esc: listen again, for the old shortcut.
          setRound((r) => ({ n: r.n + 1, changing: false }));
          return;
        }
        if (round.changing) use(captured.shortcut).catch(fail);
        else if (known.split("\n").includes(captured.shortcut)) setResult({ kind: "done" });
        else setResult({ kind: "other", shortcut: captured.shortcut });
      },
      (error: unknown) => {
        if (live) fail(error);
      },
    );
    return () => {
      live = false;
      cancel();
    };
    // capture, cancel and use are new on every render; listening again for
    // them would miss presses.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [round, known]);

  useEffect(() => {
    onDone(result.kind === "done");
  }, [result.kind, onDone]);

  const again = (change: boolean) => {
    setResult({ kind: "waiting" });
    setRound({ n: round.n + 1, changing: change });
  };
  const done = result.kind === "done";
  const other = result.kind === "other" ? result.shortcut : undefined;

  return (
    <div>
      <div
        className={`relative grid min-h-60 place-items-center rounded-lg border px-6 py-10 transition-colors duration-300 ${done ? "border-ok/50 bg-[color-mix(in_oklch,var(--ok)_5%,var(--paper))]" : "border-rule bg-paper"}`}
      >
        {done && (
          <span className="absolute top-4 right-4 grid size-6 animate-pop place-items-center rounded-full bg-ok text-paper">
            <Check className="size-4" strokeWidth={3} aria-label="Done" />
          </span>
        )}
        <div className="grid place-items-center">
          {changing ? (
            <p className="flex h-14 items-center text-lg font-semibold text-pencil">
              Press the keys you want to use
            </p>
          ) : other !== undefined ? (
            <>
              <p className="mb-3 text-sm font-medium text-pencil">You pressed</p>
              <Keys shortcut={keys(other)} size="lg" tone="other" />
            </>
          ) : (
            <Keys shortcut={pushToTalk} size="lg" tone={done ? "done" : "waiting"} />
          )}
          <p aria-live="polite" className="mt-5 min-h-6 text-center">
            <Status result={result} pushToTalk={pushToTalk} changing={changing} />
          </p>
          {other !== undefined && (
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              <Button
                onClick={() => {
                  use(other).catch(fail);
                }}
              >
                Use {keys(other)}
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  again(false);
                }}
              >
                Try {pushToTalk} again
              </Button>
            </div>
          )}
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        {handsFree === "" ? (
          <span />
        ) : (
          <p className="flex items-center gap-2 text-sm text-pencil">
            <Info className="size-4 shrink-0" aria-hidden="true" />
            <span>
              For longer texts, press <Keys shortcut={handsFree} /> to start and again to stop.
            </span>
          </p>
        )}
        {changing ? (
          <Button
            variant="ghost"
            onClick={() => {
              again(false);
            }}
          >
            Keep {pushToTalk}
          </Button>
        ) : (
          <ShortcutPresets label="Use a different shortcut">
            <DropdownMenuItem
              onSelect={() => {
                again(true);
              }}
            >
              Press new keys…
            </DropdownMenuItem>
            <DropdownMenuSeparator />
          </ShortcutPresets>
        )}
      </div>
    </div>
  );
}

function Status({
  result,
  pushToTalk,
  changing,
}: {
  result: Result;
  pushToTalk: string;
  changing: boolean;
}) {
  switch (result.kind) {
    case "done":
      return (
        <span className="font-medium text-ok">
          That’s it. Hold these keys whenever you want to dictate.
        </span>
      );
    case "other":
      return <span className="text-sm text-pencil">Expected {pushToTalk}</span>;
    case "error":
      return <span className="text-live">{result.message}</span>;
    default:
      return (
        <span className="text-pencil">
          {changing
            ? "Hold them together, then let go. Esc keeps the old one."
            : `Press and hold ${pushToTalk}, then let go.`}
        </span>
      );
  }
}
