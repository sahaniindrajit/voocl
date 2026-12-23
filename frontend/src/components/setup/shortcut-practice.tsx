import { Check } from "lucide-react";
import { useEffect, useState } from "react";
import { Keys } from "@/components/keys";
import { ShortcutPresets } from "@/components/settings/shortcut-presets";
import { Button } from "@/components/ui/button";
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

  return (
    <div>
      <div
        className={`grid place-items-center rounded-2xl border px-6 py-10 transition-colors ${done ? "border-leaf/60 bg-leaf/8" : "border-rule bg-wash/50"}`}
      >
        {changing ? (
          <p className="text-lg font-medium text-pencil">Press the keys you want to use</p>
        ) : (
          <Keys shortcut={pushToTalk} pressed={done} size="lg" />
        )}
        <p aria-live="polite" className="mt-5 flex min-h-6 items-center gap-2 text-center">
          <Status result={result} pushToTalk={pushToTalk} changing={changing} />
        </p>
        {result.kind === "other" && (
          <div className="mt-4 flex gap-2">
            <Button
              variant="outline"
              onClick={() => {
                use(result.shortcut).catch(fail);
              }}
            >
              Use {keys(result.shortcut)}
            </Button>
            <Button
              variant="ghost"
              onClick={() => {
                again(false);
              }}
            >
              Try again
            </Button>
          </div>
        )}
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-sm">
        <Button
          variant="quiet"
          onClick={() => {
            again(!changing);
          }}
        >
          {changing ? "Keep the shortcut" : "Choose another shortcut"}
        </Button>
        {!changing && <ShortcutPresets />}
      </div>
      {handsFree !== "" && (
        <p className="mt-5 text-sm text-pencil">
          For longer texts, press <Keys shortcut={handsFree} /> to start and again to stop. Esc
          cancels.
        </p>
      )}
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
        <>
          <Check className="size-4.5 text-leaf" aria-hidden="true" />
          That’s it. Hold these keys whenever you want to dictate.
        </>
      );
    case "other":
      return <>You pressed {keys(result.shortcut)}.</>;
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
