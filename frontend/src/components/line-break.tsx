import { CornerDownLeft } from "lucide-react";

/**
 * Where a line breaks in a text shown on one line, such as a snippet: a
 * small return arrow in pencil, sitting on the x-height, read as "new line".
 */
export function LineBreak() {
  return (
    <CornerDownLeft
      role="img"
      aria-label="new line"
      aria-hidden={false}
      strokeWidth={1.75}
      className="mx-0.5 inline-block size-3.5 -translate-y-px align-middle text-pencil/70"
    />
  );
}
