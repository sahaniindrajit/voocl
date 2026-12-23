import { BookA, ChevronRight, type LucideIcon, Scissors } from "lucide-react";
import { Link } from "wouter";
import { Keys } from "@/components/keys";
import { groupLabel } from "@/components/page";
import { Struck } from "@/components/struck";
import { fieldStyle } from "@/components/ui/input";
import { useMissingKey } from "@/hooks/use-missing-key";
import { useSettings } from "@/hooks/use-settings";
import { useShortcuts } from "@/hooks/use-shortcuts";
import { count } from "@/lib/format";

/** The first sentence to try, as said and as Voocl writes it. */
const said = "Um, can we meet on Tuesday, no, Thursday instead?";
const written = "Can we meet on Thursday instead?";

/** More sentences to try, each showing something Voocl does. */
const prompts = [
  "Remind me to call Sam tomorrow and to book the train.",
  "Thanks for the update. Let’s ship it on Monday.",
];

/** Before the first dictation: how to start, a box to try it in, and what to say. */
export function HomeEmpty() {
  const { settings } = useSettings();
  const { pushToTalk } = useShortcuts();
  // Without a key, nothing can be dictated, so the box waits too.
  const missing = useMissingKey();
  let placeholder = `Click here, then hold ${pushToTalk.split(" or ")[0] ?? ""} and speak`;
  if (missing !== undefined) placeholder = `Add your ${missing} key to try it here`;
  else if (pushToTalk === "") placeholder = "Try it here once you have a shortcut";
  return (
    <>
      <section
        aria-label="Start dictating"
        className="rounded-lg border border-rule bg-paper px-7 pt-6 pb-6 shadow-card"
      >
        <h2 className="text-lg font-semibold">
          {pushToTalk === "" ? (
            "Add a shortcut in Settings to start"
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
        <textarea
          rows={3}
          aria-label="Try it here"
          disabled={missing !== undefined || pushToTalk === ""}
          placeholder={placeholder}
          className={`${fieldStyle} mt-5 block resize-none py-2.5 disabled:cursor-not-allowed disabled:border-line disabled:bg-wash disabled:opacity-100`}
        />
        <h3 className={`mt-5 ${groupLabel}`}>Try saying</h3>
        <ul className="mt-1.5 space-y-1.5 text-md">
          {/* The first as you'd say it, with what cleanup takes out struck, then as Voocl writes it. */}
          <li>
            <span className="block">
              “<Struck raw={said} text={written} />”
            </span>
            <span className="block text-sm text-pencil">Voocl writes “{written}”</span>
          </li>
          {prompts.map((prompt) => (
            <li key={prompt}>“{prompt}”</li>
          ))}
        </ul>
      </section>
      <nav aria-label="Next steps" className="mt-4 grid grid-cols-2 gap-3">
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
    </>
  );
}

type NextStepProps = { href: string; icon: LucideIcon; title: string; reason: string };

/** A compact card that leads to another page: an icon, a title and why. */
function NextStep({ href, icon: Icon, title, reason }: NextStepProps) {
  return (
    <Link
      href={href}
      className="group flex h-14 items-center gap-3 rounded-lg border border-rule bg-paper px-4 shadow-card transition-colors hover:border-control"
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
