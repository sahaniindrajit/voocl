import { cn } from "cn";

type SayExampleProps = {
  /** What to say, plain, in quotes. */
  say: string;
  /** What Voocl writes, after an arrow, in pencil. */
  result: string;
  /** large: the sentence to read aloud in the setup; otherwise a line of a list. */
  large?: boolean;
  className?: string;
};

/**
 * A sentence to try, in one shape everywhere: what to say in quotes, then
 * "→" and what Voocl writes, quieter, under it.
 */
export function SayExample({ say, result, large = false, className }: SayExampleProps) {
  return (
    <span className={cn("block", className)}>
      <span
        className={cn(
          "block",
          large ? "text-lg font-semibold tracking-[-0.01em] text-ink" : "text-md text-ink",
        )}
      >
        “{say}”
      </span>
      <span className={cn("block text-pencil", large ? "mt-1 text-md" : "mt-0.5 text-sm")}>
        <span aria-hidden="true">→ </span>
        <span className="sr-only">Voocl writes </span>
        {result}
      </span>
    </span>
  );
}
