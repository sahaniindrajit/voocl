import { ArrowRightIcon } from "@phosphor-icons/react";
import { Stage } from "@/components/page";

/** What's said or heard, and what Voocl writes instead. */
export type Pair = { from: string; to: string };

type InAndOutProps = {
  /** One, or up to three next to each other. */
  pairs: Pair[];
  /** What the first of each is, such as "You say". */
  from: string;
};

/** Some of a list's own entries at work: what goes in, and larger what Voocl writes, on the stage. */
export function InAndOut({ pairs, from }: InAndOutProps) {
  if (pairs.length === 0) return null;
  const one = pairs.length === 1;
  return (
    <div className="mb-4">
      <Stage>
        <ul
          aria-label="Examples"
          className={`grid px-5 py-5 ${one ? "" : "auto-cols-fr grid-flow-col *:border-rule *:not-first:border-l *:not-first:pl-6 @max-2xl:*:nth-3:hidden"}`}
        >
          {pairs.map((pair) => (
            <li key={pair.from} className={`min-w-0 ${one ? "" : "not-last:pr-6"}`}>
              <p className="truncate text-md text-pencil select-text">
                {from} “{pair.from}”
              </p>
              <p
                className={`mt-1 flex items-center gap-2.5 ${one ? "text-xl" : "text-lg @4xl:text-figure @4xl:leading-9"}`}
              >
                <ArrowRightIcon
                  className="size-5 shrink-0 text-voice"
                  weight="bold"
                  aria-hidden="true"
                />
                <span className="sr-only">Voocl writes</span>
                <span className="min-w-0 truncate pb-0.5 type-display select-text">{pair.to}</span>
              </p>
            </li>
          ))}
        </ul>
      </Stage>
    </div>
  );
}
