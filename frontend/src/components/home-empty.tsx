import { CaretRightIcon } from "@phosphor-icons/react";
import { type ReactNode, useId, useState } from "react";
import { Link } from "wouter";
import { Keys } from "@/components/keys";
import { ModelWaitHint } from "@/components/model-wait";
import { card, rowStyle, Stage } from "@/components/page";
import { RestingVoice } from "@/components/resting-voice";
import { Struck } from "@/components/struck";
import { fieldStyle } from "@/components/ui/input";
import { useMissingKey } from "@/hooks/use-missing-key";
import { useModelWait } from "@/hooks/use-model-wait";
import { useSettings } from "@/hooks/use-settings";
import { useShortcuts } from "@/hooks/use-shortcuts";
import { count } from "@/lib/format";
import { isMac } from "@/lib/platform";
import { trySentences } from "@/lib/try-sentences";

/** The title of Home before the first dictation: the keys to hold. */
export function StartTitle() {
  const { pushToTalk } = useShortcuts();
  if (pushToTalk === "") return "Add a shortcut in Settings to start";
  return (
    <>
      Hold <Keys shortcut={pushToTalk} size="em" className="mx-1" /> in any app and start talking
    </>
  );
}

/** Under it: what happens then, and where dictations are kept. */
export function StartIntro() {
  const { settings } = useSettings();
  return (
    <>
      Let go, and the text appears where your cursor is. Dictations are kept here for{" "}
      {count(settings.historyRetentionDays, "day")}, on this computer only.
    </>
  );
}

/** Before the first dictation: how to start, a box to try it in, and what to say. */
export function HomeEmpty() {
  const { settings } = useSettings();
  const { pushToTalk } = useShortcuts();
  // Without a key or the speech model, nothing can be dictated, so the box waits too.
  const missing = useMissingKey();
  const wait = useModelWait();
  const blocked = missing !== undefined || wait !== undefined;
  const off = blocked || pushToTalk === "";
  const [focused, setFocused] = useState(false);
  const [text, setText] = useState("");
  const hintId = useId();
  let hint: ReactNode = "Click here to try it";
  // The banner over the card says what's missing and has the button, so the box only says so.
  if (missing !== undefined) hint = "Try it here once you have a key";
  else if (pushToTalk === "") hint = "Try it here once you have a shortcut";
  else if (wait !== undefined) hint = <ModelWaitHint wait={wait} />;
  else if (focused)
    hint = (
      <>
        Hold <Keys shortcut={pushToTalk} muted className="mx-0.5" /> and speak
      </>
    );
  return (
    <>
      <section aria-label="Start dictating" className={blocked ? "border-t border-rule pt-7" : ""}>
        {/* While something's missing, the page's title says so, and this what comes after it. */}
        {blocked && (
          <>
            <h2 className="mb-1.5 text-lg type-title text-pencil">
              {pushToTalk === "" ? (
                "Then add a shortcut in Settings"
              ) : (
                <>
                  Then hold <Keys shortcut={pushToTalk} size="em" muted className="mx-1" /> in any
                  app
                </>
              )}
            </h2>
            <p className="mb-5 max-w-[56ch] text-pencil">
              <StartIntro />
            </p>
          </>
        )}
        <Stage className="px-5 pt-6 pb-5">
          <RestingVoice className="mx-auto mb-6 h-20 max-w-2xl" />
          {/* The hint is drawn over the empty box, so it can show the keys as keys. */}
          <div className="relative">
            <textarea
              rows={3}
              aria-label="Try it here"
              aria-describedby={hintId}
              disabled={off}
              value={text}
              onChange={(e) => {
                setText(e.target.value);
              }}
              onFocus={() => {
                setFocused(true);
              }}
              onBlur={() => {
                setFocused(false);
              }}
              className={`${fieldStyle} block resize-none rounded-float px-3.5 py-3 text-base disabled:cursor-not-allowed disabled:bg-wash`}
            />
            {text === "" && (
              // At the box's top in every state; the model's line across the box's inner width.
              <p
                id={hintId}
                className="pointer-events-none absolute inset-x-0 top-0 px-3.5 py-3 text-md text-pencil"
              >
                {hint}
              </p>
            )}
          </div>
        </Stage>
        <div className="mt-8">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4">
            <h2 className="text-heading font-semibold">Try saying</h2>
            <p className="text-sm text-pencil">Voocl cuts what’s crossed out</p>
          </div>
          <ul className={`mt-2.5 ${card}`}>
            {trySentences(settings.mode)
              .slice(0, 2)
              .map(({ say, result }) => (
                <li key={say} className={`${rowStyle} px-5 py-3`}>
                  “<Struck raw={say} text={result} />”
                </li>
              ))}
          </ul>
          <p className="mt-4 text-sm text-pencil">
            You can close this window. Voocl keeps running in your {isMac ? "menu bar" : "tray"}.
          </p>
        </div>
      </section>
    </>
  );
}

/** Three lines that lead to what makes Voocl your own: under the history for the first ten dictations. */
export function NextSteps({ className = "" }: { className?: string }) {
  return (
    <nav aria-label="Next steps" className={className}>
      <h2 className="mb-2.5 text-heading font-semibold">Make it yours</h2>
      <div className={card}>
        <NextStep
          href="/dictionary"
          title="Add names to the dictionary"
          reason="So Voocl spells them your way"
        />
        <NextStep
          href="/snippets"
          title="Add a snippet"
          reason="Say a few words, get a longer text"
        />
        <NextStep href="/style" title="Pick a style" reason="Raw, Clean or Formal, for each app" />
      </div>
    </nav>
  );
}

type NextStepProps = { href: string; title: string; reason: string };

/** A line that leads to another page, and why to go there. */
function NextStep({ href, title, reason }: NextStepProps) {
  return (
    <Link
      href={href}
      className={`${rowStyle} group flex min-h-12 items-center gap-3 px-5 transition-colors hover:bg-hover`}
    >
      <span className="font-medium">{title}</span>
      <span className="text-md text-pencil">{reason}</span>
      <CaretRightIcon
        className="ml-auto size-3.5 text-pencil transition-transform group-hover:translate-x-0.5"
        weight="bold"
        aria-hidden="true"
      />
    </Link>
  );
}
