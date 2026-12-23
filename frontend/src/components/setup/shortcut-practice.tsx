import { Check } from "lucide-react";
import { useEffect, useState } from "react";
import { Keys } from "@/components/keys";
import { ShortcutPresets } from "@/components/settings/shortcut-presets";
import { Button } from "@/components/ui/button";
import { DropdownMenuItem, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
import { useGoEvent } from "@/hooks/use-go-event";
import { useSettings } from "@/hooks/use-settings";
import { useShortcutCapture } from "@/hooks/use-shortcut-capture";
import { useShortcuts } from "@/hooks/use-shortcuts";
import { messageOf } from "@/lib/report-error";
import { keys } from "@/lib/shortcuts";

/** Where the practice is: waiting for the keys, done, or asking what to do about other keys. */
export type PracticeState = "waiting" | "done" | "other";

type Result =
  | { kind: "waiting" }
  | { kind: "done" }
  | { kind: "other"; shortcut: string }
  | { kind: "error"; message: string };

/**
 * Has the user press the push-to-talk shortcut once, so they know it before
 * they dictate. They can take what they pressed instead, or choose another.
 */
export function ShortcutPractice({ onState }: { onState: (state: PracticeState) => void }) {
  const { settings, update } = useSettings();
  const { pushToTalk } = useShortcuts();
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
    onState(result.kind === "done" || result.kind === "other" ? result.kind : "waiting");
  }, [result.kind, onState]);

  const again = (change: boolean) => {
    setResult({ kind: "waiting" });
    setRound({ n: round.n + 1, changing: change });
  };
  const done = result.kind === "done";
  const other = result.kind === "other" ? result.shortcut : undefined;
  const held = useHeldKeys(round);

  return (
    <div>
      <div className="grid min-h-[17.5rem] place-items-center rounded-lg border border-rule bg-paper px-6 py-8 shadow-card">
        <div className="grid place-items-center">
          {changing ? (
            <p className="flex h-13 items-center text-heading font-semibold text-pencil">
              Press the keys you want to use
            </p>
          ) : other !== undefined ? (
            <>
              <p aria-live="polite" className="mb-5 text-heading font-semibold">
                Use {keys(other)} instead?
              </p>
              <Keys shortcut={keys(other)} size="lg" tone="other" />
            </>
          ) : (
            <>
              {!done && <p className="mb-5 text-heading font-semibold">Press and hold</p>}
              <Keys
                shortcut={pushToTalk}
                size="lg"
                tone={done ? "done" : "waiting"}
                lit={done ? [] : held}
              />
            </>
          )}
          {other === undefined && (
            <div aria-live="polite" className="mt-5 min-h-6 text-center">
              <Status result={result} pushToTalk={pushToTalk} changing={changing} />
              {done && <HandsFreeHint className="mt-2 max-w-[24rem] text-center" />}
            </div>
          )}
          {other !== undefined && (
            <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
              <Button
                onClick={() => {
                  use(other).catch(fail);
                }}
              >
                Use {keys(other)}
              </Button>
              <Button
                variant="outline"
                className="h-9 text-base"
                onClick={() => {
                  setResult({ kind: "done" });
                }}
              >
                Keep {pushToTalk}
              </Button>
            </div>
          )}
        </div>
      </div>
      <div className="mt-3 flex min-h-7 flex-wrap items-center justify-between gap-x-4 gap-y-2">
        {changing ? (
          <Button
            variant="text"
            onClick={() => {
              again(false);
            }}
          >
            Keep {pushToTalk}
          </Button>
        ) : (
          <ShortcutPresets label="Use a different shortcut" align="start">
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

/**
 * The keys held while Voocl waits for the shortcut, by their names as shown,
 * so each lights up as it's pressed. Empty again for every new round.
 */
function useHeldKeys(round: unknown): string[] {
  const [held, setHeld] = useState<{ round: unknown; keys: string[] }>({ round, keys: [] });
  useGoEvent("shortcut:held", (data) => {
    if (typeof data === "string") setHeld({ round, keys: keys(data).split(/\s*\+\s*/) });
  });
  return held.round === round ? held.keys : [];
}

/**
 * How to dictate longer texts, with the push-to-talk keys shown above, so the
 * two never disagree: Space while holding them locks the recording.
 */
export function HandsFreeHint({ className = "" }: { className?: string }) {
  const { pushToTalk } = useShortcuts();
  if (pushToTalk === "") return <span />;
  return (
    <p className={`animate-reveal text-sm text-pencil ${className}`}>
      <span>
        For longer texts, tap <Keys shortcut="Space" muted /> while holding{" "}
        <Keys shortcut={pushToTalk} muted />. Voocl keeps listening after you let go.
      </span>
    </p>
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
        <span className="inline-flex animate-pop items-center gap-2 font-medium text-ok">
          <Check className="size-4.5" strokeWidth={2.5} aria-hidden="true" />
          That’s it. Hold these keys whenever you want to dictate.
        </span>
      );
    case "error":
      return <span className="text-live">{result.message}</span>;
    default:
      return changing ? (
        <span className="text-pencil">Hold them together, then let go. Esc keeps the old one.</span>
      ) : (
        <span className="text-pencil">
          <span className="sr-only">Waiting for {pushToTalk}. </span>
          Hold them together, then let go.
        </span>
      );
  }
}
