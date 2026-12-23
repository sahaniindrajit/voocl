import { BookA, Scissors } from "lucide-react";
import { Link } from "wouter";
import { Keys } from "@/components/keys";
import { buttonVariants } from "@/components/ui/button";
import { fieldStyle } from "@/components/ui/input";
import { useMissingKey } from "@/hooks/use-missing-key";
import { useSettings } from "@/hooks/use-settings";
import { useShortcuts } from "@/hooks/use-shortcuts";
import { count } from "@/lib/format";

/** Sentences to try, each showing something Voocl does. */
const prompts = [
  "Um, can we meet on Tuesday, no, Thursday instead?",
  "Remind me to call Sam tomorrow and to book the train.",
  "Thanks for the update. Let’s ship it on Monday.",
];

/** Before the first dictation: how to start, a box to try it in, and what to say. */
export function HomeEmpty() {
  const { settings } = useSettings();
  const { pushToTalk } = useShortcuts();
  // Without a key, nothing can be dictated, so the box waits too.
  const paused = useMissingKey() !== undefined;
  let placeholder = `Click here, then hold ${pushToTalk.split(" or ")[0] ?? ""} and speak`;
  if (pushToTalk === "") placeholder = "Try it here once you have a shortcut";
  else if (paused) placeholder = "Try it here once your key is added";
  const link = buttonVariants({ variant: "ghost", className: "-ml-2.5 gap-1.5" });
  return (
    <>
      <section
        aria-label="Start dictating"
        className="rounded-lg border border-rule px-7 pt-6 pb-6"
      >
        <h2 className="text-lg font-semibold">
          {pushToTalk === "" ? (
            "Add a shortcut in Settings to start"
          ) : paused ? (
            <>
              Add your key, then hold <Keys shortcut={pushToTalk} size="em" className="mx-0.5" /> to
              dictate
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
        <textarea
          rows={3}
          aria-label="Try it here"
          disabled={paused || pushToTalk === ""}
          placeholder={placeholder}
          className={`${fieldStyle} mt-5 block resize-none py-2.5 disabled:cursor-not-allowed disabled:border-line disabled:bg-wash disabled:opacity-100`}
        />
        <h3 className="mt-5 text-sm font-medium text-pencil">Try saying</h3>
        <ul className="mt-1.5 space-y-1 text-md text-pencil">
          {prompts.map((prompt) => (
            <li key={prompt}>“{prompt}”</li>
          ))}
        </ul>
      </section>
      <p className="mt-4 flex gap-4">
        <Link href="/dictionary" className={link}>
          <BookA aria-hidden="true" />
          Add names to the dictionary
        </Link>
        <Link href="/snippets" className={`${link} ml-0`}>
          <Scissors aria-hidden="true" />
          Add a snippet
        </Link>
      </p>
    </>
  );
}
