import { type KeyboardEvent, useRef, useState } from "react";
import { count } from "@/lib/format";
import { type Bar, type Chart, niceTicks, type Tick } from "@/lib/usage-chart";

/**
 * Words per day, or per hour of today, as bars over lines at round steps,
 * labelled on the left. Today, or this hour, is in full green; the rest in a
 * lighter green; nothing where there were no words. Pointing at a bar dims
 * the others and shows its words; moving between them with the arrow keys
 * rings the bar instead.
 */
export function UsageChart({ chart }: { chart: Chart }) {
  const { bars, ticks: labels, caption } = chart;
  const [active, setActive] = useState<number>();
  const [pointed, setPointed] = useState<number>();
  // Hours still to come can't be reached.
  const last = bars.findLastIndex((b) => !b.future);
  const [focus, setFocus] = useState(() => {
    const now = bars.findIndex((b) => b.highlight);
    return now === -1 ? last : now;
  });
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const ticks = niceTicks(Math.max(0, ...bars.map((b) => b.words)));
  const top = ticks.at(-1) ?? 0;
  const total = bars.reduce((sum, b) => sum + b.words, 0);
  const share = (words: number) => (top > 0 ? words / top : 0);
  // Wide bars get the full 4 px corner; thin ones, of a month or the hours, 3 px.
  const corner = bars.length > 7 ? "rounded-t-[3px]" : "rounded-t-[4px]";

  const move = (e: KeyboardEvent, i: number) => {
    const next = { ArrowLeft: i - 1, ArrowRight: i + 1, Home: 0, End: last }[e.key];
    if (next === undefined || next < 0 || next > last) return;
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
            className="relative flex h-full items-end"
            onPointerLeave={() => {
              setActive(undefined);
              setPointed(undefined);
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
                disabled={bar.future}
                aria-label={`${bar.name}: ${count(bar.words, "word")}`}
                onPointerEnter={() => {
                  if (bar.future) return;
                  setActive(i);
                  setPointed(i);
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
                className="group/bar flex h-full min-w-0 flex-1 items-end justify-center outline-none disabled:cursor-default"
              >
                <BarMark
                  bar={bar}
                  height={share(bar.words)}
                  dim={pointed !== undefined && pointed !== i}
                  corner={corner}
                />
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
        <TickLabels ticks={labels} />
      </div>
    </figure>
  );
}

type BarMarkProps = { bar: Bar; height: number; dim: boolean; corner: string };

/** The ring of a bar reached with the keyboard, in the text's color in both themes. */
const ring =
  "group-focus-visible/bar:ring-2 group-focus-visible/bar:ring-ink group-focus-visible/bar:ring-offset-1 group-focus-visible/bar:ring-offset-paper";

/**
 * A bar, half as wide as its slot. While another bar is pointed at, it fades
 * to 45%; reached with the keyboard, it gets a ring.
 */
function BarMark({ bar, height, dim, corner }: BarMarkProps) {
  if (bar.future) return null;
  if (bar.words === 0) {
    // Nothing that day or hour: no mark, only the ring on the baseline while it's focused.
    return <span className={`block h-1 w-1/2 rounded-[2px] ${ring}`} />;
  }
  return (
    <span
      className={`block w-1/2 transition-opacity duration-150 ${corner} ${bar.highlight ? "bg-brand-solid" : "bg-bar"} ${dim ? "opacity-45" : ""} ${ring}`}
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

/**
 * Where a label goes: centered under its place, but never past the plot's
 * edges, where it lines up with the edge instead.
 */
function place(at: number) {
  if (at < 0.04) return { left: 0 };
  if (at > 0.96) return { right: 0 };
  return { left: `${String(at * 100)}%`, transform: "translateX(-50%)" };
}

/** The days or hours under the plot; those on its edges line up with them. */
function TickLabels({ ticks }: { ticks: Tick[] }) {
  return (
    <div aria-hidden="true" className="relative mt-2 h-5 text-sm text-pencil">
      {ticks.map((tick) => (
        <span
          key={`${tick.label}-${String(tick.at)}`}
          className={`absolute whitespace-nowrap ${tick.strong ? "font-semibold text-ink" : ""}`}
          style={place(tick.at)}
        >
          {tick.label}
        </span>
      ))}
    </div>
  );
}
