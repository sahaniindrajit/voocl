import { toast } from "sonner";

/** The message for the user. Go sends messages that are ready to show. */
export function messageOf(error: unknown): string {
  const message = error instanceof Error ? error.message : "";
  return (message || "That didn't work. Try again.").replaceAll("'", "’");
}

/** Shows an error at the bottom of the window. */
export function reportError(error: unknown): void {
  toast.error(messageOf(error));
}
