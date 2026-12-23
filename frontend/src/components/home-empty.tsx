import { Link } from "wouter";
import { Keys } from "@/components/keys";
import { fieldStyle } from "@/components/ui/input";
import { useSettings } from "@/hooks/use-settings";
import { useShortcuts } from "@/hooks/use-shortcuts";
import { count } from "@/lib/format";

/** Before the first dictation: how to start, a box to try it in, and what to set up. */
export function HomeEmpty() {
  const { settings } = useSettings();
  const { pushToTalk } = useShortcuts();
  return (
    <section aria-label="Start dictating" className="rounded-lg bg-wash px-7 pt-7 pb-6">
      <h2 className="text-lg font-semibold">
        {pushToTalk === "" ? (
          "Add a shortcut in Settings to start"
        ) : (
          <>
            Hold <Keys shortcut={pushToTalk} size="md" className="mx-0.5" /> in any app and start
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
        placeholder="Try it here: click into this box, hold the keys and speak"
        className={`${fieldStyle} mt-5 block resize-none py-2.5`}
      />
      <p className="mt-4 flex gap-5 text-sm">
        <Link href="/dictionary" className="font-medium text-pencil hover:text-ink hover:underline">
          Add names to the dictionary
        </Link>
        <Link href="/snippets" className="font-medium text-pencil hover:text-ink hover:underline">
          Add a snippet
        </Link>
      </p>
    </section>
  );
}
