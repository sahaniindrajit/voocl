import { Link } from "wouter";
import { buttonVariants } from "@/components/ui/button";
import { Mode, useSettings } from "@/hooks/use-settings";

/**
 * Across the page under the greeting while the chosen mode has no key: what's
 * wrong and the one thing to do about it.
 */
export function KeyBanner() {
  const { settings, hasOpenaiKey, hasAnthropicKey } = useSettings();
  let provider: string | undefined;
  if (settings.mode === Mode.ModeOpenAI && !hasOpenaiKey) provider = "OpenAI";
  if (settings.mode === Mode.ModeClaude && !hasAnthropicKey) provider = "Anthropic";
  if (provider === undefined) return null;
  return (
    <div
      role="status"
      className="mb-9 flex items-center gap-4 rounded-lg border border-rule border-l-warn bg-paper py-3 pr-3 pl-4 shadow-[inset_2px_0_0_var(--warn)]"
    >
      <p className="mr-auto">
        <span className="font-medium">Dictation is paused:</span>{" "}
        <span className="text-pencil">add your {provider} key.</span>
      </p>
      <Link href="/settings/transcription" className={buttonVariants()}>
        Add key
      </Link>
    </div>
  );
}
