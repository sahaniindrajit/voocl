import { CheckIcon } from "@phosphor-icons/react";
import { type ReactNode, useEffect, useState } from "react";
import { Keys } from "@/components/keys";
import { ShortcutPresets } from "@/components/settings/shortcut-presets";
import { Button } from "@/components/ui/button";
import { DropdownMenuItem, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
import { useAfter } from "@/hooks/use-after";
import { useGoEvent } from "@/hooks/use-go-event";
import { useSettings } from "@/hooks/use-settings";
import { useShortcutCapture } from "@/hooks/use-shortcut-capture";
import { useShortcuts } from "@/hooks/use-shortcuts";
import { messageOf } from "@/lib/report-error";
import { keys, missingKeys, nextStep } from "@/lib/shortcuts";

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

  // The heading, the keys and the line under them keep their places in every state.
  let heading: ReactNode = "Press and hold";
  let sub: string | undefined;
  if (changing) heading = "Press the keys you want to use";
  else if (other !== undefined) {
    heading = `You pressed ${keys(other)}`;
    sub = "Use these keys instead?";
  } else if (done) {
    heading = (
      <span className="inline-flex animate-pop items-center gap-2 text-ok">
        <CheckIcon className="size-4.5" weight="bold" aria-hidden="true" />
        That’s it
      </span>
    );
    sub = "Hold these keys whenever you want to dictate";
  }
  let shown = <Keys shortcut={pushToTalk} size="lg" tone="waiting" lit={held} />;
  if (changing)
    shown =
      held.length === 0 ? (
        <EmptyKeys />
      ) : (
        <Keys shortcut={held.join(" + ")} size="lg" tone="waiting" lit={held} />
      );
  else if (other !== undefined) shown = <Keys shortcut={keys(other)} size="lg" tone="other" />;
  else if (done) shown = <Keys shortcut={pushToTalk} size="lg" tone="done" />;

  return (
    <div>
      {/*
       * One card as tall in every state, its rows too, so the keys never move: a 44 px heading
       * (a title, and a line under it when the card asks or is done), the keys, and 48 px under
       * them for what to do next, the choice, or, once done, the tip for longer texts.
       */}
      <div className="rounded-lg bg-stage">
        <div
          data-theme="dark"
          data-stage=""
          className="px-6 py-10 text-center text-ink shorter:py-5 tall:py-14"
        >
          <div aria-live="polite" className="flex h-11 flex-col items-center justify-center">
            <p className="text-lg font-semibold tracking-[-0.012em]">{heading}</p>
            {sub !== undefined && <p className="text-sm text-pencil">{sub}</p>}
          </div>
          <div className="mt-7 flex h-16 items-center justify-center shorter:mt-3 tall:h-20">
            {shown}
          </div>
          <div
            aria-live="polite"
            className={`mt-7 flex h-12 justify-center shorter:mt-3 ${other === undefined ? "items-center" : "items-start"}`}
          >
            {other !== undefined ? (
              <OtherKeys
                other={other}
                expected={pushToTalk}
                onUse={() => {
                  use(other).catch(fail);
                }}
                onKeep={() => {
                  setResult({ kind: "done" });
                }}
              />
            ) : done ? (
              <HandsFreeHint />
            ) : (
              <Status result={result} pushToTalk={pushToTalk} changing={changing} held={held} />
            )}
          </div>
        </div>
      </div>
      {/* The way to other keys, in every state; unseen but in its place while the card asks. */}
      <div
        aria-hidden={other !== undefined}
        inert={other !== undefined}
        className={`mt-3 flex min-h-7 flex-wrap items-center justify-between gap-x-4 gap-y-2 ${other !== undefined ? "invisible" : ""}`}
      >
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
        {changing && (
          <Button
            variant="text"
            onClick={() => {
              again(false);
              // This button goes away: the keyboard goes on from the menu's, next to it.
              document.querySelector<HTMLElement>("[data-presets]")?.focus();
            }}
          >
            Keep {pushToTalk}
          </Button>
        )}
      </div>
    </div>
  );
}

/** Where the new keys will be, until one is held. */
function EmptyKeys() {
  return (
    <span aria-hidden="true" className="flex gap-2.5">
      {[0, 1].map((i) => (
        <span
          key={i}
          className="h-16 w-17 rounded-lg border-[1.5px] border-dashed border-white/40 tall:h-20 tall:w-22"
        />
      ))}
    </span>
  );
}

type OtherKeysProps = {
  other: string;
  expected: string;
  onUse: () => void;
  onKeep: () => void;
};

/** Under other keys than expected: take them, or keep the ones Voocl expected. */
function OtherKeys({ other, expected, onUse, onKeep }: OtherKeysProps) {
  return (
    <div className="flex flex-wrap items-center justify-center gap-2">
      <Button size="lg" onClick={onUse}>
        Use {keys(other)}
      </Button>
      <Button size="lg" variant="secondary" onClick={onKeep}>
        Keep {expected}
      </Button>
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
    <p
      className={`max-w-[52ch] animate-reveal text-sm leading-6 text-balance text-pencil ${className}`}
    >
      <span className="block">
        For longer texts, tap <Keys shortcut="Space" muted /> while holding{" "}
        <Keys shortcut={pushToTalk} muted />.
      </span>
      <span className="block">Voocl keeps listening after you let go.</span>
    </p>
  );
}

type StatusProps = {
  result: Result;
  pushToTalk: string;
  changing: boolean;
  /** The keys held right now, by their names as shown. */
  held: string[];
};

/** How long every key is held before the line says to let go. */
const holdFor = 600;

/** Under the keys: what to do next as they're held, that it worked, or what went wrong. */
function Status({ result, pushToTalk, changing, held }: StatusProps) {
  const heldLong = useAfter(held.length > 0 && missingKeys(pushToTalk, held).length === 0, holdFor);
  switch (result.kind) {
    case "error":
      return <span className="text-live">{result.message}</span>;
    default:
      if (changing)
        return (
          <span className="text-pencil">
            Hold them together, then let go. Esc keeps the old one.
          </span>
        );
      return (
        <span className="text-pencil">
          <span className="sr-only">Waiting for {pushToTalk}. </span>
          {nextStep(pushToTalk, held, heldLong)}
        </span>
      );
  }
}
