import { type CSSProperties, type KeyboardEvent, useRef, useState } from "react";
import { groupLabel } from "@/components/page";
import { count } from "@/lib/format";
import { type Bar, type Chart, niceTicks, type Tick } from "@/lib/usage-chart";

/**
 * Words per day, or per hour of today, as bars over lines at round steps,
 * labelled on the left. Today, or this hour, is in the strongest green; the
 * rest weaker; nothing where there were no words; a dashed line marks this
 * hour. Pointing at a bar dims all the others to one tint and shows its words
 * above the plot; moving between them with the arrow keys rings the bar
 * instead. Over the plot, what a bar counts; the period is on the tabs above.
 */
export function UsageChart({ chart }: { chart: Chart }) {
  const { bars, ticks: labels, caption, unit, now } = chart;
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
  // The axis is as wide as its longest number, so that number starts on the card's padding.
  const axis = `${String(Math.max(...ticks.map((t) => t.toLocaleString().length)))}ch`;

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
      <figcaption className={groupLabel}>{unit}</figcaption>
      {/* 48 px over the plot are kept for the words of the bar pointed at. */}
      <div
        className="grid grid-cols-[calc(var(--axis)+0.75rem)_minmax(0,1fr)] pt-12 text-sm"
        style={{ "--axis": axis } as CSSProperties}
      >
        <Axis ticks={ticks} />
        <div className="relative h-36">
          <Lines ticks={ticks} />
          {now !== undefined && <NowLine at={now} />}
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
                  wide={bars.length > 12}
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

type BarMarkProps = { bar: Bar; height: number; dim: boolean; wide: boolean };

/** The ring of a bar reached with the keyboard, in the text's color in both themes. */
const ring =
  "group-focus-visible/bar:ring-2 group-focus-visible/bar:ring-ink group-focus-visible/bar:ring-offset-1 group-focus-visible/bar:ring-offset-paper";

/**
 * A bar with 3 px corners on top and square on the baseline: half as wide as
 * its slot for days, and for the 24 hours its whole slot but 2 px, so they
 * read as one shape. While another bar is pointed at, it takes the dimmed
 * tint, today's a step stronger, so it still stands out; reached with the
 * keyboard, it gets a ring.
 */
function BarMark({ bar, height, dim, wide }: BarMarkProps) {
  if (bar.future) return null;
  const width = wide ? "w-[calc(100%-2px)]" : "w-1/2";
  if (bar.words === 0) {
    // Nothing that day or hour: no mark, only the ring on the baseline while it's focused.
    return <span className={`block h-1 ${width} rounded-[2px] ${ring}`} />;
  }
  let fill = bar.highlight ? "bg-brand-solid" : "bg-bar";
  if (dim) fill = bar.highlight ? "bg-bar-dim-today" : "bg-bar-dim";
  return (
    <span
      className={`block ${width} rounded-t-[3px] transition-colors duration-150 ${fill} ${ring}`}
      style={{ height: `max(2px, ${String(height * 100)}%)` }}
    />
  );
}

/** The numbers left of the plot, one per line of the scale. */
function Axis({ ticks }: { ticks: number[] }) {
  const top = ticks.at(-1) ?? 0;
  const label = "absolute right-3 -translate-y-1/2 text-sm text-pencil tabular-nums";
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
            className="absolute inset-x-0 h-px bg-[color-mix(in_oklab,var(--rule)_65%,var(--paper))]"
            style={{ top: `${String(100 - (tick / top) * 100)}%` }}
          />
        ),
      )}
    </div>
  );
}

/**
 * This hour: a dashed line in pencil from the top of the plot to its base,
 * behind the bars, over "Now".
 */
function NowLine({ at }: { at: number }) {
  return (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute inset-y-0 w-px -translate-x-1/2 bg-[repeating-linear-gradient(to_bottom,var(--pencil)_0_3px,transparent_3px_6px)] opacity-60"
      style={{ left: `${String(at * 100)}%` }}
    />
  );
}

/**
 * The day and its words, 8 px above the bar pointed at, and inside the
 * card: near its edges it lines up with the bar instead of centering on it.
 */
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
          className={`absolute whitespace-nowrap ${tick.strong ? "text-xs leading-5 font-medium text-ink" : ""}`}
          style={place(tick.at)}
        >
          {tick.label}
        </span>
      ))}
    </div>
  );
}
