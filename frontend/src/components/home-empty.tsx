import { BookA, ChevronRight, type LucideIcon, Scissors } from "lucide-react";
import { type ReactNode, useId, useState } from "react";
import { Link } from "wouter";
import { Keys } from "@/components/keys";
import { ModelWaitHint } from "@/components/model-wait";
import { groupLabel } from "@/components/page";
import { SayExample } from "@/components/say-example";
import { fieldStyle } from "@/components/ui/input";
import { useMissingKey } from "@/hooks/use-missing-key";
import { useModelWait } from "@/hooks/use-model-wait";
import { useSettings } from "@/hooks/use-settings";
import { useShortcuts } from "@/hooks/use-shortcuts";
import { count } from "@/lib/format";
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
  if (missing !== undefined) hint = "Dictation is paused";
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
      <section
        aria-label="Start dictating"
        className="rounded-lg border border-outline bg-paper px-7 pt-6 pb-6 shadow-card"
      >
        {/* While something's missing, the fix leads: the heading says what comes after, in pencil. */}
        <h2 className={`text-lg font-semibold ${blocked ? "text-pencil" : ""}`}>
          {pushToTalk === "" ? (
            "Add a shortcut in Settings to start"
          ) : blocked ? (
            <>
              Then hold <Keys shortcut={pushToTalk} size="em" muted className="mx-0.5" /> in any app
            </>
          ) : (
            <>
              Hold <Keys shortcut={pushToTalk} size="em" className="mx-0.5" /> in any app and start
              talking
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
            className={`${fieldStyle} block resize-none py-2.5 disabled:cursor-not-allowed disabled:border-line disabled:bg-wash disabled:opacity-100`}
          />
          {text === "" && (
            // At the box's top in every state; the model's line across the box's inner width.
            <p
              id={hintId}
              className="pointer-events-none absolute inset-x-0 top-0 px-3 py-2.5 text-md text-pencil"
            >
              {hint}
            </p>
          )}
        </div>
        <h3 className={`mt-5 ${groupLabel}`}>Try saying</h3>
        <ul className="mt-2 space-y-3">
          {trySentences.slice(0, 2).map(({ say, result }) => (
            <li key={say}>
              <SayExample say={say} result={result} />
            </li>
          ))}
        </ul>
      </section>
      <NextSteps className="mt-4" />
    </>
  );
}

/**
 * Two compact cards that lead to the Dictionary and Snippets: under the card
 * before the first dictation, and under the history for the first ten.
 */
export function NextSteps({ className = "" }: { className?: string }) {
  return (
    <nav aria-label="Next steps" className={`grid grid-cols-2 gap-3 ${className}`}>
      <NextStep
        href="/dictionary"
        icon={BookA}
        title="Add names to the dictionary"
        reason="So Voocl spells them your way"
      />
      <NextStep
        href="/snippets"
        icon={Scissors}
        title="Add a snippet"
        reason="Say a few words, get a longer text"
      />
    </nav>
  );
}

type NextStepProps = { href: string; icon: LucideIcon; title: string; reason: string };

/** A compact card that leads to another page: an icon, a title and why. */
function NextStep({ href, icon: Icon, title, reason }: NextStepProps) {
  return (
    <Link
      href={href}
      className="group flex h-14 items-center gap-3 rounded-lg border border-outline bg-paper px-4 shadow-card transition-colors hover:border-control"
    >
      <Icon className="size-4 shrink-0 text-pencil" strokeWidth={1.75} aria-hidden="true" />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-md font-medium text-ink">{title}</span>
        <span className="block truncate text-sm text-pencil">{reason}</span>
      </span>
      <ChevronRight
        className="size-4 shrink-0 text-pencil transition-transform group-hover:translate-x-0.5"
        aria-hidden="true"
      />
    </Link>
  );
}
