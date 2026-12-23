import { type KeyboardEvent, useRef, useState } from "react";
import { count } from "@/lib/format";
import { type Bar, niceMax } from "@/lib/usage-chart";

/**
 * Words per day as bars, with the top line at a round number. Pointing at a
 * bar, or moving between them with the arrow keys, shows its day and words.
 */
export function UsageChart({ bars, caption }: { bars: Bar[]; caption: string }) {
  const [active, setActive] = useState<number>();
  const [focus, setFocus] = useState(bars.length - 1);
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const top = niceMax(Math.max(0, ...bars.map((b) => b.words)));
  const total = bars.reduce((sum, b) => sum + b.words, 0);
  const shown = active === undefined ? undefined : bars[active];

  const move = (e: KeyboardEvent, i: number) => {
    const next = { ArrowLeft: i - 1, ArrowRight: i + 1, Home: 0, End: bars.length - 1 }[e.key];
    if (next === undefined || next < 0 || next >= bars.length) return;
    e.preventDefault();
    setFocus(next);
    setActive(next);
    refs.current[next]?.focus();
  };

  return (
    <figure>
      <figcaption className="mb-3 text-sm text-pencil">{caption}</figcaption>
      <div className="relative">
        {top > 0 && (
          <span className="absolute -top-2 left-0 text-xs text-pencil tabular-nums">
            {top.toLocaleString()}
          </span>
        )}
        <div
          role="group"
          aria-label={`${caption}: ${count(total, "word")}`}
          className="ml-10 flex h-36 items-end gap-0.5 border-b border-line"
          style={{
            backgroundImage: "linear-gradient(var(--rule), var(--rule))",
            backgroundSize: "100% 1px",
            backgroundRepeat: "no-repeat",
          }}
          onPointerLeave={() => {
            setActive(undefined);
          }}
        >
          {bars.map((bar, i) => (
            <button
              key={bar.date}
              ref={(el) => {
                refs.current[i] = el;
              }}
              type="button"
              tabIndex={i === focus ? 0 : -1}
              aria-label={`${bar.name}: ${count(bar.words, "word")}`}
              onPointerEnter={() => {
                setActive(i);
              }}
              onFocus={() => {
                setFocus(i);
                setActive(i);
              }}
              onBlur={() => {
                setActive(undefined);
              }}
              onKeyDown={(e) => {
                move(e, i);
              }}
              className="flex h-full min-w-0 flex-1 items-end justify-center rounded-t-[3px] focus-visible:outline-offset-1"
            >
              <span
                className={`block w-full max-w-8 rounded-t-[3px] transition-colors ${
                  bar.highlight || !bars.some((b) => b.highlight) ? "bg-leaf" : "bg-leaf/35"
                } ${active === i ? "brightness-110" : ""}`}
                style={{
                  height:
                    top > 0 && bar.words > 0 ? `max(2px, ${String((bar.words / top) * 100)}%)` : 0,
                }}
              />
            </button>
          ))}
        </div>
        {shown !== undefined && active !== undefined && (
          <p
            aria-hidden="true"
            className="pointer-events-none absolute z-10 -translate-x-1/2 rounded-sm bg-ink px-2 py-1 text-xs font-medium whitespace-nowrap text-paper tabular-nums shadow-md"
            style={{
              // Just above the bar: the plot is 9rem tall.
              top: `calc(${String(9 * (1 - (top > 0 ? shown.words / top : 0)))}rem - 2rem)`,
              left: `calc(2.5rem + (100% - 2.5rem) * ${String((active + 0.5) / bars.length)})`,
            }}
          >
            {shown.name} · {count(shown.words, "word")}
          </p>
        )}
        <BarLabels bars={bars} />
      </div>
    </figure>
  );
}

/** The days under the bars, where they don't crowd. */
function BarLabels({ bars }: { bars: Bar[] }) {
  return (
    <div aria-hidden="true" className="mt-1.5 ml-10 flex gap-0.5 text-xs text-pencil">
      {bars.map((bar, i) => (
        <span key={bar.date} className="relative h-4 min-w-0 flex-1">
          {bar.label !== "" && (
            <span
              className={`absolute whitespace-nowrap ${
                // Thin bars: the last label ends at the chart's edge.
                i === bars.length - 1 && bars.length > 7 ? "right-0" : "left-1/2 -translate-x-1/2"
              }`}
            >
              {bar.label}
            </span>
          )}
        </span>
      ))}
    </div>
  );
}
