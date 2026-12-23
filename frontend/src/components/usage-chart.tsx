import { type KeyboardEvent, useRef, useState } from "react";
import { count } from "@/lib/format";
import { type Bar, type Chart, niceTicks } from "@/lib/usage-chart";

/**
 * Words per day, or per hour of today, as bars over lines at round steps,
 * labelled on the left. Today, or this hour, is in full green; the rest in a
 * lighter green. Pointing at a bar, or moving between them with the arrow
 * keys, darkens it and shows its words.
 */
export function UsageChart({ chart }: { chart: Chart }) {
  const { bars, caption } = chart;
  const [active, setActive] = useState<number>();
  const [focus, setFocus] = useState(() => {
    const now = bars.findIndex((b) => b.highlight);
    return now === -1 ? bars.length - 1 : now;
  });
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const ticks = niceTicks(Math.max(0, ...bars.map((b) => b.words)));
  const top = ticks.at(-1) ?? 0;
  const total = bars.reduce((sum, b) => sum + b.words, 0);
  const share = (words: number) => (top > 0 ? words / top : 0);
  const thin = bars.length > 7;
  const gap = bars.length > 20 ? "gap-[2px]" : thin ? "gap-[3px]" : "gap-2";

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
      <figcaption className="mb-3 text-sm font-medium text-pencil">{caption}</figcaption>
      <div className="grid grid-cols-[2.25rem_minmax(0,1fr)]">
        <Axis ticks={ticks} />
        <div className="relative h-36">
          <Lines ticks={ticks} />
          <div
            role="group"
            aria-label={`${caption}: ${count(total, "word")}`}
            className={`relative flex h-full items-end ${gap}`}
            onPointerLeave={() => {
              setActive(undefined);
            }}
          >
            {bars.map((bar, i) => (
              <button
                key={bar.key}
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
        <BarLabels bars={bars} thin={thin} gap={gap} />
      </div>
    </figure>
  );
}

function BarMark({ bar, height, active }: { bar: Bar; height: number; active: boolean }) {
  if (bar.future) return null;
  if (bar.words === 0) {
    // Nothing that day or hour: a stub on the baseline, so it's still there.
    return <span className="block h-0.5 w-full max-w-8 rounded-full bg-line" />;
  }
  let color = bar.highlight ? "bg-brand-solid" : "bg-bar";
  if (active && !bar.highlight) color = "bg-bar-active dark:ring-2 dark:ring-brand-ink/70";
  return (
    <span
      className={`block w-full max-w-8 rounded-t-[3px] transition-colors ${color} ${
        active && bar.highlight ? "ring-2 ring-brand-solid/35" : ""
      }`}
      style={{ height: `max(2px, ${String(height * 100)}%)` }}
    />
  );
}

/** The numbers left of the plot, one per line of the scale. */
function Axis({ ticks }: { ticks: number[] }) {
  const top = ticks.at(-1) ?? 0;
  const label = "absolute right-2 -translate-y-1/2 text-sm text-pencil tabular-nums";
  return (
    <div aria-hidden="true" className="relative h-36">
      {ticks.map((tick) => (
        <span
          key={tick}
          className={label}
          style={{ top: `${String(top > 0 ? 100 - (tick / top) * 100 : 100)}%` }}
        >
          {tick.toLocaleString()}
        </span>
      ))}
    </div>
  );
}

function Lines({ ticks }: { ticks: number[] }) {
  const top = ticks.at(-1) ?? 0;
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0">
      {ticks.map((tick) =>
        tick === 0 ? (
          <span key={tick} className="absolute inset-x-0 bottom-0 h-px bg-line" />
        ) : (
          <span
            key={tick}
            className="absolute inset-x-0 h-px bg-rule"
            style={{ top: `${String(100 - (tick / top) * 100)}%` }}
          />
        ),
      )}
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

/** The days or hours under the bars, where they don't crowd. */
function BarLabels({ bars, thin, gap }: { bars: Bar[]; thin: boolean; gap: string }) {
  return (
    <div aria-hidden="true" className={`mt-2 flex text-sm text-pencil ${gap}`}>
      {bars.map((bar, i) => (
        <span key={bar.key} className="relative h-5 min-w-0 flex-1">
          {bar.label !== "" && (
            <span
              className={`absolute whitespace-nowrap ${
                // Thin bars: the first label starts and the last ends at the chart's edges.
                i === bars.length - 1 && thin
                  ? "right-0"
                  : i === 0 && thin
                    ? "left-0"
                    : "left-1/2 -translate-x-1/2"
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
