import { type KeyboardEvent, useRef, useState } from "react";
import { count } from "@/lib/format";
import { type Bar, niceMax } from "@/lib/usage-chart";

/**
 * Words per day as bars over a baseline at 0 and a line at half the top, both
 * labelled on the left. Today is in full blue. Pointing at a bar, or moving
 * between them with the arrow keys, shows its day and words.
 */
export function UsageChart({ bars, caption }: { bars: Bar[]; caption: string }) {
  const [active, setActive] = useState<number>();
  const [focus, setFocus] = useState(bars.length - 1);
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const top = niceMax(Math.max(0, ...bars.map((b) => b.words)));
  const total = bars.reduce((sum, b) => sum + b.words, 0);
  const share = (words: number) => (top > 0 ? words / top : 0);
  const thin = bars.length > 7;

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
      <figcaption className="mb-3 text-xs font-semibold text-pencil">{caption}</figcaption>
      <div className="grid grid-cols-[2rem_minmax(0,1fr)]">
        <Axis top={top} />
        <div className="relative h-36">
          <Lines />
          <div
            role="group"
            aria-label={`${caption}: ${count(total, "word")}`}
            className={`relative flex h-full items-end ${thin ? "gap-[3px]" : "gap-2"}`}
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
                className="group/bar flex h-full min-w-0 flex-1 items-end justify-center rounded-t-[3px] focus-visible:outline-offset-1"
              >
                <BarMark bar={bar} height={share(bar.words)} active={active === i} />
              </button>
            ))}
          </div>
          {active !== undefined && bars[active] !== undefined && (
            <Tip
              bar={bars[active]}
              at={active}
              of={bars.length}
              height={share(bars[active].words)}
            />
          )}
        </div>
        <span />
        <BarLabels bars={bars} thin={thin} />
      </div>
    </figure>
  );
}

function BarMark({ bar, height, active }: { bar: Bar; height: number; active: boolean }) {
  if (bar.words === 0) {
    // An empty day: a stub on the baseline, so the day is still there.
    return <span className="block h-0.5 w-full max-w-8 rounded-full bg-rule" />;
  }
  return (
    <span
      className={`block w-full max-w-8 rounded-t-[3px] transition-[filter] ${
        bar.highlight ? "bg-leaf" : "bg-bar"
      } ${active ? "brightness-110 dark:brightness-125" : ""}`}
      style={{ height: `max(2px, ${String(height * 100)}%)` }}
    />
  );
}

/** The numbers left of the plot: the top, half of it, and 0. */
function Axis({ top }: { top: number }) {
  const label = "absolute right-2 -translate-y-1/2 text-xs text-pencil tabular-nums";
  return (
    <div aria-hidden="true" className="relative h-36">
      {top > 0 && (
        <>
          <span className={`${label} top-0`}>{top.toLocaleString()}</span>
          <span className={`${label} top-1/2`}>{(top / 2).toLocaleString()}</span>
        </>
      )}
      <span className={`${label} top-full`}>0</span>
    </div>
  );
}

function Lines() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0">
      <span className="absolute inset-x-0 top-0 h-px bg-rule" />
      <span className="absolute inset-x-0 top-1/2 h-px bg-rule" />
      <span className="absolute inset-x-0 bottom-0 h-px bg-line" />
    </div>
  );
}

/** The day and its words, 8 px above the bar and inside the chart's edges. */
function Tip({ bar, at, of, height }: { bar: Bar; at: number; of: number; height: number }) {
  const x = (at + 0.5) / of;
  const align =
    x < 0.15
      ? "translate-x-[-12px]"
      : x > 0.85
        ? "-translate-x-[calc(100%-12px)]"
        : "-translate-x-1/2";
  return (
    <p
      aria-hidden="true"
      className={`pointer-events-none absolute z-10 rounded-sm bg-ink px-2 py-1 text-xs whitespace-nowrap text-paper shadow-md ${align}`}
      style={{ left: `${String(x * 100)}%`, bottom: `calc(${String(height * 100)}% + 8px)` }}
    >
      <span className="block opacity-80">{bar.name}</span>
      <span className="block font-semibold tabular-nums">{count(bar.words, "word")}</span>
    </p>
  );
}

/** The days under the bars, where they don't crowd. */
function BarLabels({ bars, thin }: { bars: Bar[]; thin: boolean }) {
  return (
    <div
      aria-hidden="true"
      className={`mt-2 flex text-xs text-pencil ${thin ? "gap-[3px]" : "gap-2"}`}
    >
      {bars.map((bar, i) => (
        <span key={bar.date} className="relative h-4 min-w-0 flex-1">
          {bar.label !== "" && (
            <span
              className={`absolute whitespace-nowrap ${
                // Thin bars: the last label ends at the chart's edge.
                i === bars.length - 1 && thin ? "right-0" : "left-1/2 -translate-x-1/2"
              } ${bar.highlight ? "font-semibold text-ink" : ""}`}
            >
              {bar.label}
            </span>
          )}
        </span>
      ))}
    </div>
  );
}
