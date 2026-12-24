import {
  ArrowRightIcon,
  BookBookmarkIcon,
  type Icon,
  LightningIcon,
  PenNibIcon,
} from "@phosphor-icons/react";
import { type ReactNode, useId, useState } from "react";
import { Link } from "wouter";
import { Keys } from "@/components/keys";
import { ModelWaitHint } from "@/components/model-wait";
import { card, groupLabel } from "@/components/page";
import { Struck } from "@/components/struck";
import { VoiceBars } from "@/components/voice-bars";
import { fieldStyle } from "@/components/ui/input";
import { useMissingKey } from "@/hooks/use-missing-key";
import { useModelWait } from "@/hooks/use-model-wait";
import { useSettings } from "@/hooks/use-settings";
import { useShortcuts } from "@/hooks/use-shortcuts";
import { count } from "@/lib/format";
import { isMac } from "@/lib/platform";
import { trySentences } from "@/lib/try-sentences";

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
      <section aria-label="Start dictating" className={`${card} overflow-hidden`}>
        <div className="bg-stage">
          <div data-theme="dark" data-stage="" className="rounded-none px-7 pt-7 pb-6 text-ink">
            <VoiceBars className="mb-4 h-8 gap-1 [&>span]:w-[5px]" />
            {/* While something's missing, the fix leads: the heading says what comes after, in pencil. */}
            <h2
              className={`type-display text-figure leading-9 text-balance ${blocked ? "text-pencil" : ""}`}
            >
              {pushToTalk === "" ? (
                "Add a shortcut in Settings to start"
              ) : blocked ? (
                <>
                  Then hold <Keys shortcut={pushToTalk} size="em" muted className="mx-1" /> in any
                  app
                </>
              ) : (
                <>
                  Hold <Keys shortcut={pushToTalk} size="em" className="mx-1" /> in any app and
                  start talking
                </>
              )}
            </h2>
            <p className="mt-1.5 max-w-[56ch] text-pencil">
              Let go, and the text appears where your cursor is. Dictations are kept here for{" "}
              {count(settings.historyRetentionDays, "day")}, on this computer only.
            </p>
            {/* The hint is drawn over the empty box, so it can show the keys as keys. */}
            <div className="relative mt-5">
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
                className={`${fieldStyle} block resize-none rounded-float border-white/35 bg-white/[0.07] px-3.5 py-3 text-base disabled:cursor-not-allowed disabled:bg-white/[0.04]`}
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
          </div>
        </div>
        <div className="px-7 pt-5 pb-6">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4">
            <h3 className={groupLabel}>Try saying</h3>
            <p className="text-sm text-pencil">Voocl cuts what’s crossed out</p>
          </div>
          <ul className="mt-3 grid gap-x-8 gap-y-4 @2xl:grid-cols-2">
            {trySentences(settings.mode)
              .slice(0, 2)
              .map(({ say, result }) => (
                <li key={say}>
                  “<Struck raw={say} text={result} />”
                </li>
              ))}
          </ul>
          <p className="mt-5 border-t border-rule pt-4 text-sm text-pencil">
            You can close this window. Voocl keeps running in your {isMac ? "menu bar" : "tray"}.
          </p>
        </div>
      </section>
      <NextSteps className="mt-5" />
    </>
  );
}

/**
 * Three cards that lead to what makes Voocl your own: under the card before
 * the first dictation, and under the history for the first ten.
 */
export function NextSteps({ className = "" }: { className?: string }) {
  return (
    <nav aria-label="Next steps" className={`grid grid-cols-3 gap-4 ${className}`}>
      <NextStep
        href="/dictionary"
        icon={BookBookmarkIcon}
        title="Add names to the dictionary"
        reason="So Voocl spells them your way"
      />
      <NextStep
        href="/snippets"
        icon={LightningIcon}
        title="Add a snippet"
        reason="Say a few words, get a longer text"
      />
      <NextStep
        href="/style"
        icon={PenNibIcon}
        title="Pick a style"
        reason="Raw, Clean or Formal, for each app"
      />
    </nav>
  );
}

type NextStepProps = { href: string; icon: Icon; title: string; reason: string };

/** A card that leads to another page: an icon, a title and why. */
function NextStep({ href, icon: Icon, title, reason }: NextStepProps) {
  return (
    <Link
      href={href}
      className={`${card} group flex flex-col px-4.5 pt-4 pb-4 transition-colors hover:border-control`}
    >
      <span className="mb-3 flex items-center justify-between">
        <Icon className="size-6 text-leaf" weight="duotone" aria-hidden="true" />
        <ArrowRightIcon
          className="size-4 text-pencil transition-transform group-hover:translate-x-0.5"
          weight="bold"
          aria-hidden="true"
        />
      </span>
      <span className="block text-md font-semibold text-ink">{title}</span>
      <span className="mt-0.5 block text-sm text-pencil">{reason}</span>
    </Link>
  );
}
